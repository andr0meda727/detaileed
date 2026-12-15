import type { ReactNode } from 'react';
import { MessagesSquare } from 'lucide-react';
import { EmptyState, cn } from '@detaileed/ui';
import { useConversation } from '../api/queries';
import type { ChatSide, Conversation } from '../model/types';
import { ChatThread } from './ChatThread';
import { ConversationList } from './ConversationList';

export interface ChatInboxProps {
  side: ChatSide;
  /** The open conversation (the app keeps it in the URL); null shows only the list on phones. */
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Times and day headings are shown in this zone. */
  timeZone: string;
  /** Shown before the first conversation, e.g. how to start one. */
  emptyMessage: string;
  emptyAction?: ReactNode;
  /** Something at the right of the thread's header, e.g. a link to the studio. */
  threadAction?: (conversation: Conversation) => ReactNode;
  /** Its height, at least: the thread scrolls inside it. */
  className?: string;
}

/**
 * The inbox: conversations on the left, the open one on the right. Below `md` it shows one of them at a time (the
 * thread has a back button), so it works on phones.
 */
export function ChatInbox({
  side,
  selectedId,
  onSelect,
  timeZone,
  emptyMessage,
  emptyAction,
  threadAction,
  className,
}: ChatInboxProps) {
  const conversation = useConversation(side, selectedId);
  return (
    <div
      className={cn(
        'grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-lg border border-border bg-surface',
        'md:grid-cols-[280px_minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)]',
        className,
      )}
    >
      <div className={cn('min-h-0 overflow-y-auto md:border-r md:border-border', selectedId && 'max-md:hidden')}>
        <ConversationList
          side={side}
          selectedId={selectedId}
          onSelect={onSelect}
          timeZone={timeZone}
          emptyMessage={emptyMessage}
          emptyAction={emptyAction}
        />
      </div>
      <div className={cn('min-h-0', !selectedId && 'max-md:hidden')}>
        {selectedId ? (
          <ChatThread
            key={selectedId}
            side={side}
            conversationId={selectedId}
            conversation={conversation}
            timeZone={timeZone}
            onBack={() => onSelect(null)}
            headerAction={conversation && threadAction?.(conversation)}
          />
        ) : (
          <EmptyState icon={MessagesSquare} message="Wybierz rozmowę z listy." className="h-full" />
        )}
      </div>
    </div>
  );
}
