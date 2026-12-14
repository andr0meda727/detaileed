import type {
  ConversationDto,
  CursorResponseOfMessageDto,
  MessageDto,
  PagedResponseOfBookingRequestDto,
  PagedResponseOfConversationDto,
  UnreadCountDto,
} from '@detaileed/api-client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CUSTOMER, OWNER, call, ownerStudios, signIn, startMock, type Mock } from './helpers.ts';

let mock: Mock;
let owner: string;
let customer: string;
let studios: { full: string; empty: string };
beforeAll(async () => {
  mock = await startMock();
  owner = await signIn(mock, OWNER);
  customer = await signIn(mock, CUSTOMER);
  studios = await ownerStudios(mock, owner);
});
afterAll(() => mock.close());
beforeEach(() => call(mock, null, 'POST', '/__mock/reset'));

const studioCall = <T>(method: string, path: string, body?: unknown) =>
  call<T>(mock, owner, method, path, { studioId: studios.full, body });
const customerCall = <T>(method: string, path: string, body?: unknown) =>
  call<T>(mock, customer, method, path, { body });

const studioInbox = async () =>
  (await studioCall<PagedResponseOfConversationDto>('GET', '/api/conversations')).body.items;
const customerInbox = async () =>
  (await customerCall<PagedResponseOfConversationDto>('GET', '/api/me/conversations')).body.items;
const send = (path: string, body: string, clientMessageId = crypto.randomUUID()) => ({ body, clientMessageId, path });

describe('chat sample data', () => {
  it('fills the busy studio inbox, newest first, with unread messages from a new customer', async () => {
    const inbox = await studioInbox();
    expect(inbox.map((c) => c.customerName)).toEqual(['Marta Zielińska', 'Piotr Kowalczyk', 'Ewa Nowicka']);
    expect(inbox.map((c) => Number(c.unreadCount))).toEqual([0, 2, 0]);
    const unread = await studioCall<UnreadCountDto>('GET', '/api/conversations/unread-count');
    expect(unread.body.count).toBe(2);
  });

  it("gives the demo customer two studios, the studio's last answer unread", async () => {
    const inbox = await customerInbox();
    expect(inbox.map((c) => [c.studioName, Number(c.unreadCount)])).toEqual([
      ['Auto Spa Mokotów', 1],
      ['Perła Car Care', 0],
    ]);
    // The studio has read everything Marta wrote.
    expect(inbox[0].otherSideReadUpTo).not.toBeNull();
  });
});

describe('chat', () => {
  it('pages messages newest first with a cursor', async () => {
    const [conversation] = await customerInbox();
    const path = `/api/me/conversations/${conversation.id}/messages`;
    const first = (await customerCall<CursorResponseOfMessageDto>('GET', `${path}?Limit=3`)).body;
    expect(first.items).toHaveLength(3);
    expect(first.nextCursor).not.toBeNull();
    const rest = (await customerCall<CursorResponseOfMessageDto>('GET', `${path}?Limit=3&Cursor=${first.nextCursor}`))
      .body;
    expect(rest.items).toHaveLength(1);
    expect(rest.nextCursor).toBeNull();
    const all = [...first.items, ...rest.items].map((m) => m.sentAt);
    expect(all).toEqual([...all].sort().reverse());
    expect((await customerCall('GET', `${path}?Cursor=nonsense`)).status).toBe(400);
  });

  it('sends once per client id, and the other side sees it unread until it reads it', async () => {
    const [conversation] = await customerInbox();
    const message = send(`/api/me/conversations/${conversation.id}/messages`, '  Dziękuję, pasuje!  ');
    const sent = await customerCall<MessageDto>('POST', message.path, message);
    expect(sent.body).toMatchObject({ body: 'Dziękuję, pasuje!', side: 'Customer' });
    const retried = await customerCall<MessageDto>('POST', message.path, message);
    expect(retried.body.id).toBe(sent.body.id);

    const inStudio = (await studioInbox()).find((c) => c.id === conversation.id)!;
    expect(Number(inStudio.unreadCount)).toBe(1);
    expect(inStudio.lastMessagePreview).toBe('Dziękuję, pasuje!');

    const read = await studioCall('POST', `/api/conversations/${conversation.id}/read`, {
      upToMessageId: sent.body.id,
    });
    expect(read.status).toBe(204);
    expect(Number((await studioInbox()).find((c) => c.id === conversation.id)!.unreadCount)).toBe(0);
    // The customer sees the receipt.
    expect((await customerInbox())[0].otherSideReadUpTo).toBe(sent.body.sentAt);
  });

  it('rejects empty and too long messages, and conversations of others', async () => {
    const [conversation] = await customerInbox();
    const path = `/api/me/conversations/${conversation.id}/messages`;
    expect((await customerCall('POST', path, send(path, '   '))).status).toBe(400);
    expect((await customerCall('POST', path, send(path, 'x'.repeat(2001)))).status).toBe(400);
    const elsewhere = await call(mock, owner, 'GET', `/api/conversations/${conversation.id}/messages`, {
      studioId: studios.empty,
    });
    expect(elsewhere.status).toBe(404);
    const otherConversation = (await studioInbox()).find((c) => c.customerName === 'Piotr Kowalczyk')!;
    const read = await customerCall('POST', `/api/me/conversations/${conversation.id}/read`, {
      upToMessageId: otherConversation.id,
    });
    expect(read.status).toBe(404);
  });

  it('lets a customer write to a published studio, but not to an unknown one', async () => {
    const { body: pins } = await call<{ items: { studioId: string; name: string }[] }>(
      mock,
      null,
      'GET',
      '/api/public/studios?PageSize=100',
    );
    const fresh = pins.items.find((p) => !['Auto Spa Mokotów', 'Perła Car Care'].includes(p.name))!;
    const opened = await customerCall<ConversationDto>('POST', '/api/me/conversations', { studioId: fresh.studioId });
    expect(opened.body.studioName).toBe(fresh.name);
    // Opened but empty: not listed until the first message.
    expect((await customerInbox()).some((c) => c.id === opened.body.id)).toBe(false);
    const again = await customerCall<ConversationDto>('POST', '/api/me/conversations', { studioId: fresh.studioId });
    expect(again.body.id).toBe(opened.body.id);

    const unknown = await customerCall<{ code: string }>('POST', '/api/me/conversations', {
      studioId: crypto.randomUUID(),
    });
    expect(unknown.body.code).toBe('CHAT_STUDIO_NOT_AVAILABLE');
  });

  it('lets staff write first to the account behind one of their requests', async () => {
    const { body } = await studioCall<PagedResponseOfBookingRequestDto>('GET', '/api/booking-requests?PageSize=100');
    const fromMarta = body.items.find((r) => r.customerName === 'Marta Zielińska')!;
    const fromOther = body.items.find((r) => r.customerName !== 'Marta Zielińska')!;
    const opened = await studioCall<ConversationDto>('POST', '/api/conversations', { bookingRequestId: fromMarta.id });
    expect(opened.body.customerName).toBe('Marta Zielińska');
    expect((await studioInbox())[0].id).toBe(opened.body.id);
    const other = await studioCall<ConversationDto>('POST', '/api/conversations', { bookingRequestId: fromOther.id });
    expect(other.body.customerName).toBe(fromOther.customerName);
    expect(other.body.id).not.toBe(opened.body.id);
    const unknown = await studioCall<{ code: string }>('POST', '/api/conversations', {
      bookingRequestId: '00000000-0000-4000-8000-000000000000',
    });
    expect(unknown.body.code).toBe('CHAT_NO_CONTACT');
  });
});
