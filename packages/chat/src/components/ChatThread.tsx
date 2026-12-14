import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, MessageSquareDashed, SearchX } from 'lucide-react';
import { ApiError } from '@detaileed/api-client';
import { getApiErrorMessage } from '@detaileed/domain/apiErrors';
import { Alert, Avatar, Button, EmptyState, Skeleton } from '@detaileed/ui';
import { useMarkRead, useMessages, useSendMessage } from '../api/queries';
import { unsavedOf } from '../model/messages';
import {
  newClientMessageId,
  otherPartyName,
  type ChatSide,
  type Conversation,
  type OutgoingMessage,
} from '../model/types';
import { MessageComposer } from './MessageComposer';
import { MessageLog } from './MessageLog';
import { useDocumentVisible } from './useDocumentVisible';

export interface ChatThreadProps {
  side: ChatSide;
  conversationId: string;
  /** The conversation's names and read state; null when only its id is known (it then shows a generic title). */
  conversation: Conversation | null;
  timeZone: string;
  /** Back to the list, on phones where the list and the thread don't fit side by side. */
  onBack?: () => void;
  /** E.g. a link to the studio's page, at the right of the header. */
  headerAction?: ReactNode;
}

function ThreadSkeleton() {
  return (
    <div className="flex flex-1 flex-col justify-end gap-3 p-4" aria-busy="true" aria-label="Wczytywanie wiadomości">
      <Skeleton className="h-9 w-2/3 rounded-lg" />
      <Skeleton className="h-9 w-1/2 self-end rounded-lg" />
      <Skeleton className="h-14 w-3/5 rounded-lg" />
    </div>
  );
}

/**
 * One conversation: its messages, the composer, and the read state. Sending shows the message at once and keeps it
 * (with "Ponów") if it fails; a retry reuses its id, so the API never saves it twice. Messages from the other side
 * are marked read while the thread is open and the tab visible. Remount it (`key`) for another conversation.
 */
export function ChatThread({ side, conversationId, conversation, timeZone, onBack, headerAction }: ChatThreadProps) {
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useMessages(
    side,
    conversationId,
  );
  const send = useSendMessage(side);
  const { mutate: markRead } = useMarkRead(side);
  const visible = useDocumentVisible();
  const [outbox, setOutbox] = useState<OutgoingMessage[]>([]);
  const firstNewest = useRef<string | null>(null);
  const markedUpTo = useRef<string | null>(null);

  const messages = data?.pages.flatMap((p) => p.items) ?? [];
  const newest = messages[0];
  const unreadCount = conversation?.unreadCount ?? 0;

  // Read when the newest message is the other side's and it is unread, or came while the thread was open.
  useEffect(() => {
    if (!newest) return;
    firstNewest.current ??= newest.id;
    if (newest.side === side || markedUpTo.current === newest.id || !visible) return;
    if (unreadCount === 0 && newest.id === firstNewest.current) return;
    markedUpTo.current = newest.id;
    markRead({ conversationId, upToMessageId: newest.id });
  }, [newest, side, visible, unreadCount, conversationId, markRead]);

  const deliver = (message: OutgoingMessage) => {
    const { clientMessageId, body } = message;
    setOutbox((all) => [
      ...all.filter((o) => o.clientMessageId !== clientMessageId),
      { clientMessageId, body, status: 'sending' },
    ]);
    // mutateAsync: every send settles its own message (mutate's callbacks fire only for the latest call).
    send.mutateAsync({ conversationId, body, clientMessageId }).then(
      () => setOutbox((all) => all.filter((o) => o.clientMessageId !== clientMessageId)),
      (err: unknown) => {
        const reason =
          err instanceof ApiError && err.status === 429
            ? 'Za dużo wiadomości naraz, spróbuj za chwilę.'
            : getApiErrorMessage(err, 'Nie wysłano.');
        setOutbox((all) =>
          all.map((o) => (o.clientMessageId === clientMessageId ? { ...o, status: 'failed', error: reason } : o)),
        );
      },
    );
  };

  const name = conversation ? otherPartyName(conversation, side) : 'Rozmowa';
  const notFound = isError && error instanceof ApiError && error.status === 404;

  let body: ReactNode;
  if (isLoading) body = <ThreadSkeleton />;
  else if (notFound) body = <EmptyState icon={SearchX} message="Nie znaleziono tej rozmowy." className="flex-1" />;
  else if (isError) {
    body = (
      <Alert
        tone="danger"
        className="m-4"
        title="Nie udało się wczytać wiadomości"
        action={
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Spróbuj ponownie
          </Button>
        }
      />
    );
  } else if (messages.length === 0 && outbox.length === 0) {
    body = (
      <EmptyState icon={MessageSquareDashed} message={`Napisz pierwszą wiadomość do: ${name}.`} className="flex-1" />
    );
  } else {
    body = (
      <MessageLog
        side={side}
        messages={messages}
        outgoing={unsavedOf(outbox, messages)}
        otherSideReadUpTo={conversation?.otherSideReadUpTo ?? null}
        timeZone={timeZone}
        hasOlder={hasNextPage}
        loadingOlder={isFetchingNextPage}
        onLoadOlder={() => void fetchNextPage()}
        onRetry={deliver}
        onDiscard={(o) => setOutbox((all) => all.filter((x) => x.clientMessageId !== o.clientMessageId))}
      />
    );
  }

  return (
    <section aria-label={`Rozmowa: ${name}`} className="flex h-full min-h-0 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
        {onBack && (
          <Button
            variant="ghost"
            size="sm"
            icon={ArrowLeft}
            aria-label="Wróć do rozmów"
            onClick={onBack}
            className="-ml-2 md:hidden"
          />
        )}
        <Avatar name={name} decorative />
        <h2 className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{name}</h2>
        {headerAction}
      </header>
      {body}
      {!notFound && (
        <MessageComposer
          label={`Wiadomość do: ${name}`}
          onSend={(text) => deliver({ clientMessageId: newClientMessageId(), body: text, status: 'sending' })}
        />
      )}
    </section>
  );
}
