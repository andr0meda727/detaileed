import { describe, expect, it } from 'vitest';
import {
  addMessage,
  compareMoments,
  dayLabel,
  isSeen,
  lastMessageLabel,
  newestFirst,
  threadEntries,
  unsavedOf,
} from '../../src/model/messages';
import { otherPartyName, toConversation } from '../../src/model/types';
import type { ChatMessage } from '../../src/model/types';

const TZ = 'Europe/Warsaw';

const message = (id: string, sentAt: string, side: ChatMessage['side'] = 'Customer'): ChatMessage => ({
  id,
  conversationId: 'c1',
  side,
  body: `wiadomość ${id}`,
  sentAt,
  clientMessageId: `client-${id}`,
});

describe('compareMoments', () => {
  it('orders by time, down to the microseconds the API sends', () => {
    expect(compareMoments('2026-12-14T10:00:00.000001Z', '2026-12-14T10:00:00Z')).toBe(1);
    expect(compareMoments('2026-12-14T10:00:00.123400Z', '2026-12-14T10:00:00.1234Z')).toBe(0);
    expect(compareMoments('2026-12-14T09:59:59.999Z', '2026-12-14T10:00:00Z')).toBe(-1);
  });
});

describe('addMessage', () => {
  const older = message('a', '2026-12-14T10:00:00Z');
  const newer = message('b', '2026-12-14T10:05:00Z');

  it('puts a new message first and ignores one already loaded', () => {
    const pages = [{ items: [older], nextCursor: 'x' }];
    const added = addMessage(pages, newer);
    expect(added[0].items.map((m) => m.id)).toEqual(['b', 'a']);
    expect(added[0].nextCursor).toBe('x');
    expect(addMessage(added, newer)).toBe(added);
  });

  it('starts the first page of an empty conversation', () => {
    expect(addMessage([], older)).toEqual([{ items: [older], nextCursor: null }]);
  });

  it('breaks ties of the same moment by id, newest first', () => {
    const sameTime = [message('1', older.sentAt), message('2', older.sentAt)].sort(newestFirst);
    expect(sameTime.map((m) => m.id)).toEqual(['2', '1']);
  });
});

describe('unsavedOf and isSeen', () => {
  it('keeps only outgoing messages the API has not returned yet', () => {
    const saved = [message('a', '2026-12-14T10:00:00Z')];
    const outbox = [
      { clientMessageId: 'client-a', body: 'x', status: 'sending' as const },
      { clientMessageId: 'new', body: 'y', status: 'failed' as const },
    ];
    expect(unsavedOf(outbox, saved).map((o) => o.clientMessageId)).toEqual(['new']);
  });

  it("marks this side's messages sent up to the other side's receipt as seen", () => {
    const mine = message('a', '2026-12-14T10:00:00.5Z');
    expect(isSeen(mine, 'Customer', '2026-12-14T10:00:00.5Z')).toBe(true);
    expect(isSeen(mine, 'Customer', '2026-12-14T10:00:00.4Z')).toBe(false);
    expect(isSeen(mine, 'Customer', null)).toBe(false);
    expect(isSeen(mine, 'Studio', '2026-12-15T00:00:00Z')).toBe(false);
  });
});

describe('days', () => {
  const today = '2026-12-14';

  it('names today, yesterday and older days', () => {
    expect(dayLabel(today, today)).toBe('Dziś');
    expect(dayLabel('2026-12-13', today)).toBe('Wczoraj');
    expect(dayLabel('2026-12-07', today)).toBe('poniedziałek, 7 grudnia');
    expect(dayLabel('2025-12-07', today)).toBe('niedziela, 7 grudnia 2025');
  });

  it("heads each day's messages in the studio's zone, newest first", () => {
    // 23:30 UTC on the 13th is already the 14th in Warsaw.
    const messages = [
      message('c', '2026-12-14T09:00:00Z'),
      message('b', '2026-12-13T23:30:00Z'),
      message('a', '2026-12-13T10:00:00Z'),
    ];
    const entries = threadEntries(messages, TZ, today).map((e) => (e.type === 'day' ? e.label : e.message.id));
    expect(entries).toEqual(['c', 'b', 'Dziś', 'a', 'Wczoraj']);
  });

  it('labels the newest message of a conversation by how long ago it came', () => {
    expect(lastMessageLabel('2026-12-14T09:05:00Z', TZ, today)).toBe('10:05');
    expect(lastMessageLabel('2026-12-13T09:05:00Z', TZ, today)).toBe('wczoraj');
    expect(lastMessageLabel('2026-12-01T09:05:00Z', TZ, today)).toBe('1 gru');
    expect(lastMessageLabel('2025-12-01T09:05:00Z', TZ, today)).toBe('1 gru 2025');
  });
});

describe('conversations', () => {
  it('turns counts into numbers and names the other side', () => {
    const conversation = toConversation({
      id: 'c1',
      studioId: 's1',
      studioName: 'Auto Spa',
      customerName: 'Marta',
      lastMessageAt: null,
      lastMessagePreview: null,
      unreadCount: '3',
      otherSideReadUpTo: null,
    });
    expect(conversation.unreadCount).toBe(3);
    expect(otherPartyName(conversation, 'Customer')).toBe('Auto Spa');
    expect(otherPartyName(conversation, 'Studio')).toBe('Marta');
  });
});
