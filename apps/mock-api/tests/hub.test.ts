import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';
import type { MessageDto, PagedResponseOfConversationDto } from '@detaileed/api-client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CUSTOMER, EMPLOYEE, OWNER, call, ownerStudios, signIn, startMock, type Mock } from './helpers.ts';

let mock: Mock;
let owner: string;
let customer: string;
let studios: { full: string; empty: string };
const open: HubConnection[] = [];

beforeAll(async () => {
  mock = await startMock();
  owner = await signIn(mock, OWNER);
  customer = await signIn(mock, CUSTOMER);
  studios = await ownerStudios(mock, owner);
});
afterEach(async () => {
  await Promise.all(open.splice(0).map((c) => c.stop()));
});
afterAll(() => mock.close());
beforeEach(() => call(mock, null, 'POST', '/__mock/reset'));

/** A started connection of the real SignalR client, as the apps open it. */
async function connect(token: string) {
  const connection = new HubConnectionBuilder()
    .withUrl(`${mock.url}/hubs/chat`, { accessTokenFactory: () => token, withCredentials: false })
    .configureLogging(LogLevel.None)
    .build();
  open.push(connection);
  await connection.start();
  return connection;
}

/** Resolves with the first event `name` the connection receives. */
const next = <T>(connection: HubConnection, name: string) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${name} within 5 s`)), 5_000);
    connection.on(name, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

async function martasConversation() {
  const { body } = await call<PagedResponseOfConversationDto>(mock, customer, 'GET', '/api/me/conversations');
  return body.items.find((c) => c.studioName === 'Auto Spa Mokotów')!;
}

describe('chat hub', () => {
  it("pushes a customer's message to staff watching the studio, and the read receipt back", async () => {
    const staff = await connect(owner);
    await staff.invoke('WatchStudio', studios.full);
    const marta = await connect(customer);
    const conversation = await martasConversation();

    const received = next<MessageDto>(staff, 'MessageReceived');
    const ownTab = next<MessageDto>(marta, 'MessageReceived');
    const { body: sent } = await call<MessageDto>(
      mock,
      customer,
      'POST',
      `/api/me/conversations/${conversation.id}/messages`,
      { body: { body: 'Czy w piątek też pracujecie?', clientMessageId: crypto.randomUUID() } },
    );
    expect(await received).toEqual(sent);
    expect((await ownTab).id).toBe(sent.id);

    const receipt = next<{ conversationId: string; side: string; upTo: string }>(marta, 'ConversationRead');
    await call(mock, owner, 'POST', `/api/conversations/${conversation.id}/read`, {
      studioId: studios.full,
      body: { upToMessageId: sent.id },
    });
    expect(await receipt).toEqual({ conversationId: conversation.id, side: 'Studio', upTo: sent.sentAt });
  });

  it("refuses to watch a studio the caller doesn't work at", async () => {
    const employee = await connect(await signIn(mock, EMPLOYEE));
    await expect(employee.invoke('WatchStudio', studios.empty)).rejects.toThrow(/access/);
    await expect(employee.invoke('WatchStudio', studios.full)).resolves.toBeNull();
  });

  it('refuses a connection without a valid token', async () => {
    await expect(connect('not-a-token')).rejects.toThrow();
  });
});
