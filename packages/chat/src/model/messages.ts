import { addDays, dayInZone, formatDay, formatInZone, timeInZone } from '@detaileed/domain/studioTime';
import type { ChatMessage, ChatSide, MessagePage, OutgoingMessage } from './types';

/**
 * Compares two UTC moments from the API. They carry up to microseconds, which `Date` drops, so equal milliseconds
 * fall back to the digits after them; a plain string comparison would go wrong when the precision differs.
 */
export function compareMoments(a: string, b: string): number {
  const byMs = Date.parse(a) - Date.parse(b);
  if (byMs !== 0) return Math.sign(byMs);
  const micros = (moment: string) => Number((/\.(\d+)/.exec(moment)?.[1] ?? '').padEnd(9, '0').slice(3));
  return Math.sign(micros(a) - micros(b));
}

/** The API's order: newest first, the id breaking ties (as Postgres compares UUIDs). */
export const newestFirst = (a: ChatMessage, b: ChatMessage) =>
  compareMoments(b.sentAt, a.sentAt) || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

/**
 * Pages of a conversation with one more message (sent here, or pushed live). A message already in a page changes
 * nothing, so a push of your own message after the send's answer is harmless.
 */
export function addMessage(pages: MessagePage[], message: ChatMessage): MessagePage[] {
  if (pages.some((page) => page.items.some((m) => m.id === message.id))) return pages;
  if (pages.length === 0) return [{ items: [message], nextCursor: null }];
  const [first, ...older] = pages;
  return [{ ...first, items: [...first.items, message].sort(newestFirst) }, ...older];
}

/** Messages still being sent (or failed) that the loaded messages don't contain yet. */
export const unsavedOf = (outbox: OutgoingMessage[], saved: ChatMessage[]) =>
  outbox.filter((o) => !saved.some((m) => m.clientMessageId === o.clientMessageId));

/** Whether the other side has read this side's message (the read receipt covers everything sent until then). */
export const isSeen = (message: ChatMessage, side: ChatSide, otherSideReadUpTo: string | null) =>
  message.side === side && otherSideReadUpTo !== null && compareMoments(message.sentAt, otherSideReadUpTo) <= 0;

/** "Dziś", "Wczoraj", or the date ("poniedziałek, 7 grudnia"; with the year when it isn't this year's). */
export function dayLabel(day: string, today: string): string {
  if (day === today) return 'Dziś';
  if (day === addDays(today, -1)) return 'Wczoraj';
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return formatDay(day, { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
}

export type ThreadEntry = { type: 'message'; message: ChatMessage } | { type: 'day'; day: string; label: string };

/**
 * The thread's rows, newest first like the messages: each day's messages followed by that day's heading, which the
 * thread shows above them (it lays out bottom-up, so new messages stay in view).
 */
export function threadEntries(messages: ChatMessage[], timeZone: string, today: string): ThreadEntry[] {
  const entries: ThreadEntry[] = [];
  messages.forEach((message, i) => {
    entries.push({ type: 'message', message });
    const day = dayInZone(message.sentAt, timeZone);
    const older = messages[i + 1];
    if (!older || dayInZone(older.sentAt, timeZone) !== day) {
      entries.push({ type: 'day', day, label: dayLabel(day, today) });
    }
  });
  return entries;
}

/** When the newest message came, for the conversation list: the time today, "wczoraj", else a short date. */
export function lastMessageLabel(moment: string, timeZone: string, today: string): string {
  const day = dayInZone(moment, timeZone);
  if (day === today) return timeInZone(moment, timeZone);
  if (day === addDays(today, -1)) return 'wczoraj';
  return formatInZone(moment, timeZone, {
    day: 'numeric',
    month: 'short',
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
  });
}
