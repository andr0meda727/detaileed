import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readAccessToken } from '../auth/sessions.ts';
import { onChatEvent, type ChatEvent } from '../routes/chat.ts';
import { db } from '../store/store.ts';

/**
 * The API's chat hub (`/hubs/chat`) for `@microsoft/signalr` clients, without a WebSocket server: negotiation offers
 * only the long-polling transport, which is plain HTTP (GET waits for messages, POST sends, DELETE closes), and the
 * client falls back to it by itself. Messages use SignalR's JSON hub protocol, records ending in `\x1e`.
 *
 * Like the API's `ChatHub`, clients only listen: a customer gets their conversations' events, and staff get a
 * studio's after calling `WatchStudio(studioId)` (refused unless they work there).
 */
export const CHAT_HUB_PATH = '/hubs/chat';

const RECORD_SEPARATOR = '\x1e';
/** How long a poll waits for a message before answering empty (the client polls again at once). */
const POLL_WAIT_MS = 20_000;
/** A connection whose client stopped polling this long ago is dropped. */
const IDLE_MS = 60_000;

interface Connection {
  token: string;
  userId: string;
  studios: Set<string>;
  /** Records waiting for the next poll. */
  outbox: string[];
  poll: { res: ServerResponse; timer: NodeJS.Timeout } | null;
  handshakeDone: boolean;
  /** The first poll only finishes connecting: it is answered at once, empty. */
  connected: boolean;
  lastSeen: number;
}

const connections = new Map<string, Connection>();

const record = (message: unknown) => JSON.stringify(message) + RECORD_SEPARATOR;

function reply(res: ServerResponse, status: number, body = '', type = 'text/plain') {
  res.writeHead(status, body ? { 'Content-Type': `${type}; charset=utf-8` } : {}).end(body);
}

/** The signed-in user: `Authorization: Bearer …` or, as the API allows under /hubs, `?access_token=`. */
function userOf(req: IncomingMessage, url: URL): string | null {
  const header = /^Bearer\s+(.+)$/i.exec(req.headers.authorization ?? '')?.[1];
  const token = header ?? url.searchParams.get('access_token');
  const claims = token ? readAccessToken(token.trim()) : 'invalid';
  if (typeof claims === 'string') return null;
  return db().users.some((u) => u.id === claims.sub) ? claims.sub : null;
}

function flush(connection: Connection) {
  if (!connection.poll || connection.outbox.length === 0) return;
  const { res, timer } = connection.poll;
  clearTimeout(timer);
  connection.poll = null;
  reply(res, 200, connection.outbox.splice(0).join(''));
}

function send(connection: Connection, message: unknown) {
  connection.outbox.push(record(message));
  flush(connection);
}

function close(connection: Connection) {
  connections.delete(connection.token);
  if (connection.poll) {
    clearTimeout(connection.poll.timer);
    // 204 tells the client the connection is over.
    reply(connection.poll.res, 204);
    connection.poll = null;
  }
}

function dropIdle() {
  const now = Date.now();
  for (const connection of connections.values()) {
    if (!connection.poll && now - connection.lastSeen > IDLE_MS) close(connection);
  }
}

function deliver(event: ChatEvent) {
  dropIdle();
  for (const connection of connections.values()) {
    if (connection.userId === event.customerUserId || connection.studios.has(event.studioId)) {
      send(connection, { type: 1, target: event.target, arguments: [event.payload] });
    }
  }
}
onChatEvent.push(deliver);

/** A hub method call from the client; only `WatchStudio` exists. */
function invoke(connection: Connection, message: { invocationId?: string; target?: string; arguments?: unknown[] }) {
  const complete = (error?: string) => {
    if (message.invocationId === undefined) return;
    send(connection, { type: 3, invocationId: message.invocationId, ...(error ? { error } : { result: null }) });
  };
  if (message.target?.toLowerCase() !== 'watchstudio') {
    return complete(`Failed to invoke '${message.target}' because it does not exist.`);
  }
  const studioId = message.arguments?.[0];
  const member = db().memberships.some((m) => m.studioId === studioId && m.userId === connection.userId);
  if (typeof studioId !== 'string' || !member) {
    return complete(
      "An unexpected error occurred invoking 'WatchStudio' on the server. HubException: You do not have access to this studio.",
    );
  }
  connection.studios.add(studioId);
  complete();
}

async function readText(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

/** Messages from the client: the handshake first, then invocations, pings and close. */
async function receive(connection: Connection, req: IncomingMessage, res: ServerResponse) {
  const records = (await readText(req)).split(RECORD_SEPARATOR).filter(Boolean);
  for (const text of records) {
    let message: { type?: number; protocol?: string; target?: string; invocationId?: string; arguments?: unknown[] };
    try {
      message = JSON.parse(text);
    } catch {
      continue;
    }
    if (!connection.handshakeDone) {
      connection.handshakeDone = true;
      send(connection, message.protocol === 'json' ? {} : { error: `Protocol '${message.protocol}' not supported.` });
    } else if (message.type === 1) {
      invoke(connection, message);
    } else if (message.type === 7) {
      close(connection);
    }
  }
  reply(res, 200);
}

function poll(connection: Connection, req: IncomingMessage, res: ServerResponse) {
  if (!connection.connected) {
    connection.connected = true;
    return reply(res, 200);
  }
  // A newer poll replaces a waiting one.
  if (connection.poll) {
    clearTimeout(connection.poll.timer);
    reply(connection.poll.res, 200);
  }
  const timer = setTimeout(() => {
    connection.poll = null;
    reply(res, 200);
  }, POLL_WAIT_MS);
  connection.poll = { res, timer };
  req.on('close', () => {
    if (connection.poll?.res === res) {
      clearTimeout(timer);
      connection.poll = null;
    }
  });
  flush(connection);
}

/** Handles a request under `/hubs`; false when the path is not a hub. */
export async function handleHub(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
  const path = url.pathname.replace(/\/+$/, '').toLowerCase();
  const method = (req.method ?? 'GET').toUpperCase();

  if (path === `${CHAT_HUB_PATH}/negotiate` && method === 'POST') {
    dropIdle();
    const userId = userOf(req, url);
    if (!userId) {
      reply(res, 401);
      return true;
    }
    const token = randomUUID();
    connections.set(token, {
      token,
      userId,
      studios: new Set(),
      outbox: [],
      poll: null,
      handshakeDone: false,
      connected: false,
      lastSeen: Date.now(),
    });
    const body = {
      negotiateVersion: 1,
      connectionId: randomUUID(),
      connectionToken: token,
      availableTransports: [{ transport: 'LongPolling', transferFormats: ['Text', 'Binary'] }],
    };
    reply(res, 200, JSON.stringify(body), 'application/json');
    return true;
  }

  if (path !== CHAT_HUB_PATH) return false;
  const connection = connections.get(url.searchParams.get('id') ?? '');
  if (!connection) {
    reply(res, 404, 'No Connection with that ID');
    return true;
  }
  connection.lastSeen = Date.now();
  if (method === 'GET') poll(connection, req, res);
  else if (method === 'POST') await receive(connection, req, res);
  else if (method === 'DELETE') {
    close(connection);
    reply(res, 202);
  } else reply(res, 405);
  return true;
}
