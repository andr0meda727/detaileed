import type {
  ChatSide,
  ConversationDto,
  CursorResponseOfMessageDto,
  MarkReadRequest,
  MessageDto,
  OpenConversationRequest,
  OpenStudioConversationRequest,
  SendMessageRequest,
  UnreadCountDto,
} from '@detaileed/api-client';
import { HttpError, noContent, problem, validationProblem } from '../http.ts';
import { route, type MockRequest, type Route } from '../router.ts';
import { requireStudio, requireUser } from '../store/context.ts';
import { newId } from '../store/ids.ts';
import { paged } from '../store/paging.ts';
import { db } from '../store/store.ts';
import type { ChatConversation, ChatMessage } from '../store/types.ts';
import { publishedStudio } from './marketplace.ts';

/** As the API: a message is at most this long after trimming; the list shows a one-line preview. */
const MAX_BODY_LENGTH = 2000;
const PREVIEW_LENGTH = 100;

/** What the API pushes over its hub after a change; the hub (`src/hub`) delivers it to both sides. */
export type ChatEvent =
  | { target: 'MessageReceived'; studioId: string; customerUserId: string; payload: MessageDto }
  | {
      target: 'ConversationRead';
      studioId: string;
      customerUserId: string;
      payload: { conversationId: string; side: ChatSide; upTo: string };
    };

/** Listeners of chat changes (the hub registers one). */
export const onChatEvent: ((event: ChatEvent) => void)[] = [];

const emit = (event: ChatEvent) => onChatEvent.forEach((listener) => listener(event));

/** Who asks: a side of the conversation and how to find that side's conversations. */
interface Caller {
  side: ChatSide;
  userId: string;
  owns: (c: ChatConversation) => boolean;
}

function studioCaller(req: MockRequest): Caller {
  const { user, studio } = requireStudio(req);
  return { side: 'Studio', userId: user.id, owns: (c) => c.studioId === studio.id };
}

function customerCaller(req: MockRequest): Caller {
  const user = requireUser(req);
  return { side: 'Customer', userId: user.id, owns: (c) => c.customerUserId === user.id };
}

const other = (side: ChatSide): ChatSide => (side === 'Customer' ? 'Studio' : 'Customer');
const readUpTo = (c: ChatConversation, side: ChatSide) => (side === 'Customer' ? c.customerReadUpTo : c.studioReadUpTo);

/** Messages of the other side this side hasn't read. */
function unreadCount(c: ChatConversation, side: ChatSide): number {
  const upTo = readUpTo(c, side);
  return db().messages.filter((m) => m.conversationId === c.id && m.side !== side && (upTo === null || m.sentAt > upTo))
    .length;
}

const toConversationDto = (c: ChatConversation, side: ChatSide) =>
  ({
    id: c.id,
    studioId: c.studioId,
    studioName: c.studioName,
    customerName: c.customerName,
    lastMessageAt: c.lastMessageAt,
    lastMessagePreview: c.lastMessagePreview,
    unreadCount: unreadCount(c, side),
    otherSideReadUpTo: readUpTo(c, other(side)),
  }) satisfies ConversationDto;

const toMessageDto = (m: ChatMessage) =>
  ({
    id: m.id,
    conversationId: m.conversationId,
    side: m.side,
    body: m.body,
    sentAt: m.sentAt,
    clientMessageId: m.clientMessageId,
  }) satisfies MessageDto;

/** The caller's conversation; someone else's is "not found" too. */
function findConversation(caller: Caller, id: string): ChatConversation {
  const conversation = db().conversations.find((c) => c.id === id && caller.owns(c));
  if (!conversation) throw problem(404, 'CONVERSATION_NOT_FOUND', 'Nie znaleziono rozmowy.');
  return conversation;
}

/** Newest first; ties broken by id, as the API's keyset order. */
const newestFirst = (a: ChatMessage, b: ChatMessage) => b.sentAt.localeCompare(a.sentAt) || b.id.localeCompare(a.id);

const encodeCursor = (m: ChatMessage) => Buffer.from(JSON.stringify([m.sentAt, m.id])).toString('base64url');

function decodeCursor(cursor: string): [string, string] {
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (Array.isArray(value) && typeof value[0] === 'string' && typeof value[1] === 'string') {
      return [value[0], value[1]];
    }
  } catch {
    // Falls through to the API's error below.
  }
  throw problem(400, 'INVALID_CURSOR', 'Nieprawidłowy kursor stronicowania.');
}

function messagesPage(conversation: ChatConversation, query: URLSearchParams): CursorResponseOfMessageDto {
  const limit = Number(query.get('Limit') ?? query.get('limit') ?? 20);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw validationProblem({ Limit: ['Limit musi być między 1 a 100.'] });
  }
  const cursor = query.get('Cursor') ?? query.get('cursor');
  const after = cursor ? decodeCursor(cursor) : null;
  const older = db()
    .messages.filter((m) => m.conversationId === conversation.id)
    .sort(newestFirst)
    .filter((m) => !after || m.sentAt < after[0] || (m.sentAt === after[0] && m.id < after[1]));
  const items = older.slice(0, limit);
  const hasMore = older.length > limit;
  return { items: items.map(toMessageDto), nextCursor: hasMore ? encodeCursor(items[items.length - 1]) : null };
}

const preview = (text: string) => {
  const line = text
    .split(/[\r\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
  return line.length <= PREVIEW_LENGTH ? line : `${line.slice(0, PREVIEW_LENGTH - 1).trimEnd()}…`;
};

/** Moves a side's read state forward to `upTo`; whether it changed. */
function markRead(c: ChatConversation, side: ChatSide, upTo: string): boolean {
  const current = readUpTo(c, side);
  if (current !== null && current >= upTo) return false;
  if (side === 'Customer') c.customerReadUpTo = upTo;
  else c.studioReadUpTo = upTo;
  return true;
}

function sendMessage(caller: Caller, req: MockRequest) {
  const conversation = findConversation(caller, req.params.id);
  const body = (req.body ?? {}) as Partial<SendMessageRequest>;
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  const errors: Record<string, string[]> = {};
  if (!text) errors.Body = ['Wiadomość nie może być pusta.'];
  else if (text.length > MAX_BODY_LENGTH) errors.Body = [`Wiadomość może mieć najwyżej ${MAX_BODY_LENGTH} znaków.`];
  if (!body.clientMessageId) errors.ClientMessageId = ['Brakuje identyfikatora wiadomości.'];
  if (Object.keys(errors).length > 0) throw validationProblem(errors);

  // A retry with the same id returns the saved message and pushes nothing.
  const saved = db().messages.find(
    (m) => m.conversationId === conversation.id && m.side === caller.side && m.clientMessageId === body.clientMessageId,
  );
  if (saved) return toMessageDto(saved);

  // Never dated before the previous message, so the order stays right.
  const now = new Date().toISOString();
  const sentAt = conversation.lastMessageAt && conversation.lastMessageAt > now ? conversation.lastMessageAt : now;
  const message: ChatMessage = {
    id: newId(),
    conversationId: conversation.id,
    side: caller.side,
    body: text,
    sentAt,
    clientMessageId: body.clientMessageId!,
  };
  db().messages.push(message);
  conversation.lastMessageAt = sentAt;
  conversation.lastMessagePreview = preview(text);
  // Your own message counts as read by your side.
  markRead(conversation, caller.side, sentAt);
  const dto = toMessageDto(message);
  emit({
    target: 'MessageReceived',
    studioId: conversation.studioId,
    customerUserId: conversation.customerUserId,
    payload: dto,
  });
  return dto;
}

function readMessages(caller: Caller, req: MockRequest) {
  const conversation = findConversation(caller, req.params.id);
  const body = (req.body ?? {}) as Partial<MarkReadRequest>;
  if (!body.upToMessageId) throw validationProblem({ UpToMessageId: ['Wskaż ostatnią przeczytaną wiadomość.'] });
  const message = db().messages.find((m) => m.id === body.upToMessageId && m.conversationId === conversation.id);
  if (!message) throw problem(404, 'MESSAGE_NOT_FOUND', 'Nie znaleziono wiadomości w tej rozmowie.');
  if (markRead(conversation, caller.side, message.sentAt)) {
    emit({
      target: 'ConversationRead',
      studioId: conversation.studioId,
      customerUserId: conversation.customerUserId,
      payload: { conversationId: conversation.id, side: caller.side, upTo: message.sentAt },
    });
  }
  return noContent();
}

/** The conversation of this studio and customer, started (without messages) if there is none yet. */
function getOrStart(studio: { id: string; name: string }, customerUserId: string, customerName: string) {
  const found = db().conversations.find((c) => c.studioId === studio.id && c.customerUserId === customerUserId);
  if (found) return found;
  const conversation: ChatConversation = {
    id: newId(),
    studioId: studio.id,
    customerUserId,
    studioName: studio.name,
    customerName,
    createdAt: new Date().toISOString(),
    lastMessageAt: null,
    lastMessagePreview: null,
    customerReadUpTo: null,
    studioReadUpTo: null,
  };
  db().conversations.push(conversation);
  return conversation;
}

/** A customer writes to a published studio; an existing conversation is returned even if the studio was unpublished. */
function openAsCustomer(req: MockRequest) {
  const user = requireUser(req);
  const { studioId } = (req.body ?? {}) as Partial<OpenConversationRequest>;
  if (!studioId) throw validationProblem({ StudioId: ['Wybierz studio.'] });
  const existing = db().conversations.find((c) => c.studioId === studioId && c.customerUserId === user.id);
  if (existing) return toConversationDto(existing, 'Customer');

  let studio;
  try {
    studio = publishedStudio(studioId);
  } catch (err) {
    if (!(err instanceof HttpError)) throw err;
    throw problem(404, 'CHAT_STUDIO_NOT_AVAILABLE', 'Z tym studiem nie można teraz rozpocząć rozmowy.');
  }
  const profile = db().profiles.find((p) => p.userId === user.id);
  if (!profile) {
    throw problem(400, 'CHAT_PROFILE_REQUIRED', 'Uzupełnij swoje dane kontaktowe, zanim napiszesz do studia.');
  }
  if (db().memberships.some((m) => m.studioId === studio.id && m.userId === user.id)) {
    throw problem(400, 'CHAT_OWN_STUDIO', 'Nie możesz pisać do studia, w którym pracujesz.');
  }
  return toConversationDto(getOrStart(studio, user.id, profile.name), 'Customer');
}

/** Staff write first only to a customer account that sent the studio a booking request. */
function openAsStudio(req: MockRequest) {
  const { studio } = requireStudio(req);
  const { bookingRequestId } = (req.body ?? {}) as Partial<OpenStudioConversationRequest>;
  if (!bookingRequestId) throw validationProblem({ BookingRequestId: ['Wybierz prośbę o rezerwację.'] });
  const request = db().onlineRequests.find((r) => r.id === bookingRequestId && r.studioId === studio.id);
  if (!request?.customerUserId) {
    throw problem(
      404,
      'CHAT_NO_CONTACT',
      'Rozmowę można rozpocząć tylko z klientem, który wysłał prośbę o rezerwację.',
    );
  }
  return toConversationDto(getOrStart(studio, request.customerUserId, request.customerName), 'Studio');
}

/** One side's routes under `prefix`; `caller` checks who asks. */
const conversationRoutes = (prefix: string, caller: (req: MockRequest) => Caller) => [
  route('GET', prefix, (req) => {
    const who = caller(req);
    const items = db()
      .conversations.filter((c) => who.owns(c) && c.lastMessageAt !== null)
      .sort((a, b) => b.lastMessageAt!.localeCompare(a.lastMessageAt!) || b.id.localeCompare(a.id))
      .map((c) => toConversationDto(c, who.side));
    return paged(items, req.query);
  }),
  route('GET', `${prefix}/unread-count`, (req) => {
    const who = caller(req);
    const count = db()
      .conversations.filter(who.owns)
      .reduce((sum, c) => sum + unreadCount(c, who.side), 0);
    return { count } satisfies UnreadCountDto;
  }),
  route('GET', `${prefix}/{id}/messages`, (req) =>
    messagesPage(findConversation(caller(req), req.params.id), req.query),
  ),
  route('POST', `${prefix}/{id}/messages`, (req) => sendMessage(caller(req), req)),
  route('POST', `${prefix}/{id}/read`, (req) => readMessages(caller(req), req)),
];

/** The chat between customers and studios: staff under `/api/conversations`, customers under `/api/me/conversations`. */
export const chatRoutes: Route[] = [
  route('POST', '/api/conversations', openAsStudio),
  ...conversationRoutes('/api/conversations', studioCaller),
  route('POST', '/api/me/conversations', openAsCustomer),
  ...conversationRoutes('/api/me/conversations', customerCaller),
];
