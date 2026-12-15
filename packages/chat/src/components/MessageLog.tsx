import { Button } from '@detaileed/ui';
import { timeInZone, todayInZone } from '@detaileed/domain/studioTime';
import { isSeen, threadEntries } from '../model/messages';
import type { ChatMessage, ChatSide, OutgoingMessage } from '../model/types';
import { MessageBubble } from './MessageBubble';

/** Messages of one side closer together than this form a run, with the time under the last one only. */
const RUN_GAP_MS = 5 * 60_000;

interface MessageLogProps {
  side: ChatSide;
  /** Saved messages, newest first. */
  messages: ChatMessage[];
  /** Messages being sent or failed, oldest first. */
  outgoing: OutgoingMessage[];
  otherSideReadUpTo: string | null;
  timeZone: string;
  hasOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onRetry: (message: OutgoingMessage) => void;
  onDiscard: (message: OutgoingMessage) => void;
}

const endsRun = (message: ChatMessage, newer: ChatMessage | undefined) =>
  !newer || newer.side !== message.side || Date.parse(newer.sentAt) - Date.parse(message.sentAt) > RUN_GAP_MS;

/**
 * The conversation, laid out bottom-up (`flex-col-reverse`, newest first in the DOM): it opens scrolled to the newest
 * message, keeps it in view as messages arrive, and older pages load above without the view jumping.
 */
export function MessageLog({
  side,
  messages,
  outgoing,
  otherSideReadUpTo,
  timeZone,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  onRetry,
  onDiscard,
}: MessageLogProps) {
  const today = todayInZone(timeZone);
  const entries = threadEntries(messages, timeZone, today);
  const position = new Map(messages.map((m, i) => [m.id, i]));
  // The receipt is shown once, under this side's newest message.
  const newestMine = outgoing.length === 0 ? messages.find((m) => m.side === side) : undefined;

  return (
    <div
      role="log"
      aria-label="Wiadomości"
      tabIndex={0}
      className="flex min-h-0 flex-1 flex-col-reverse gap-1.5 overflow-y-auto px-4 py-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      {[...outgoing].reverse().map((o) => (
        <MessageBubble
          key={o.clientMessageId}
          mine
          body={o.body}
          meta={
            o.status === 'sending' ? (
              'Wysyłanie…'
            ) : (
              <>
                <span className="text-danger">{o.error ?? 'Nie wysłano.'}</span>
                <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => onRetry(o)}>
                  Ponów
                </Button>
                <Button variant="ghost" size="sm" className="h-6 px-1.5" onClick={() => onDiscard(o)}>
                  Usuń
                </Button>
              </>
            )
          }
        />
      ))}
      {entries.map((entry) => {
        if (entry.type === 'day') {
          return (
            <p key={`day-${entry.day}`} className="py-3 text-center text-xs text-faint first-letter:uppercase">
              {entry.label}
            </p>
          );
        }
        const { message } = entry;
        const newer = messages[(position.get(message.id) ?? 0) - 1];
        const showMeta = endsRun(message, newer) || message === newestMine;
        const receipt =
          message === newestMine ? (isSeen(message, side, otherSideReadUpTo) ? 'Przeczytano' : 'Wysłano') : null;
        return (
          <MessageBubble
            key={message.id}
            mine={message.side === side}
            body={message.body}
            meta={
              showMeta && (
                <>
                  <time dateTime={message.sentAt} className="font-mono tabular-nums">
                    {timeInZone(message.sentAt, timeZone)}
                  </time>
                  {receipt && <span>· {receipt}</span>}
                </>
              )
            }
          />
        );
      })}
      {hasOlder && (
        <Button variant="ghost" size="sm" className="self-center" loading={loadingOlder} onClick={onLoadOlder}>
          Wcześniejsze wiadomości
        </Button>
      )}
    </div>
  );
}
