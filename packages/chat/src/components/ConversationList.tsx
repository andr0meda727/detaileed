import { MessagesSquare } from 'lucide-react';
import { Alert, Avatar, Button, EmptyState, Skeleton, cn } from '@detaileed/ui';
import { todayInZone } from '@detaileed/domain/studioTime';
import { useConversations } from '../api/queries';
import { lastMessageLabel } from '../model/messages';
import { otherPartyName, type ChatSide, type Conversation } from '../model/types';
import { UnreadBadge } from './UnreadBadge';

interface ConversationListProps {
  side: ChatSide;
  selectedId: string | null;
  onSelect: (id: string) => void;
  timeZone: string;
  /** What to show before the first conversation (one sentence, as `EmptyState` wants). */
  emptyMessage: string;
  emptyAction?: React.ReactNode;
}

function ConversationRow({
  conversation,
  side,
  selected,
  today,
  timeZone,
  onSelect,
}: {
  conversation: Conversation;
  side: ChatSide;
  selected: boolean;
  today: string;
  timeZone: string;
  onSelect: (id: string) => void;
}) {
  const name = otherPartyName(conversation, side);
  const unread = conversation.unreadCount > 0;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(conversation.id)}
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 outline-none',
          'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          selected ? 'bg-muted' : 'hover:bg-muted',
        )}
      >
        <Avatar name={name} decorative />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline gap-2">
            <span className={cn('truncate text-sm text-foreground', unread && 'font-medium')}>{name}</span>
            {conversation.lastMessageAt && (
              <span className="ml-auto shrink-0 font-mono text-xs tabular-nums text-faint">
                {lastMessageLabel(conversation.lastMessageAt, timeZone, today)}
              </span>
            )}
          </span>
          <span className="flex items-center gap-2">
            <span className={cn('truncate text-sm', unread ? 'text-foreground' : 'text-muted-foreground')}>
              {conversation.lastMessagePreview}
            </span>
            {unread && <UnreadBadge count={conversation.unreadCount} className="ml-auto" />}
          </span>
        </span>
      </button>
    </li>
  );
}

/** The side's conversations, newest first: who, the last message and how many are unread. */
export function ConversationList({
  side,
  selectedId,
  onSelect,
  timeZone,
  emptyMessage,
  emptyAction,
}: ConversationListProps) {
  const { data, isLoading, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useConversations(side);
  const today = todayInZone(timeZone);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4" aria-busy="true" aria-label="Wczytywanie rozmów">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton circle width={32} height={32} />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <Alert
        tone="danger"
        className="m-4"
        title="Nie udało się wczytać rozmów"
        action={
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Spróbuj ponownie
          </Button>
        }
      />
    );
  }
  const conversations = data?.pages.flatMap((p) => p.items) ?? [];
  if (conversations.length === 0) {
    return <EmptyState icon={MessagesSquare} message={emptyMessage} action={emptyAction} />;
  }
  return (
    <div className="flex flex-col">
      <ul aria-label="Rozmowy" className="divide-y divide-border">
        {conversations.map((c) => (
          <ConversationRow
            key={c.id}
            conversation={c}
            side={side}
            selected={c.id === selectedId}
            today={today}
            timeZone={timeZone}
            onSelect={onSelect}
          />
        ))}
      </ul>
      {hasNextPage && (
        <Button
          variant="ghost"
          size="sm"
          className="m-2"
          loading={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          Pokaż starsze rozmowy
        </Button>
      )}
    </div>
  );
}
