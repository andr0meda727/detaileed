'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Store } from 'lucide-react';
import { ChatInbox } from '@detaileed/chat';
import { DEFAULT_TIME_ZONE } from '@detaileed/domain/studioTime';
import { Button } from '@detaileed/ui';
import { OpenStudioConversation } from '@/features/chat/components/OpenStudioConversation';
import { messagesPath } from '@/features/chat/model/paths';

/**
 * The customer's conversations with studios. The open one is `?conversation=`; `?studio=` (from a studio's page)
 * starts or finds the conversation with that studio first.
 */
export function MyMessagesView() {
  const params = useSearchParams();
  const router = useRouter();
  const studioId = params.get('studio');

  return (
    <div className="space-y-4">
      {studioId && <OpenStudioConversation studioId={studioId} />}
      <ChatInbox
        side="Customer"
        selectedId={params.get('conversation')}
        onSelect={(id) => router.push(messagesPath(id), { scroll: false })}
        // Conversations don't carry the studio's time zone yet; every studio is in Poland for now.
        timeZone={DEFAULT_TIME_ZONE}
        emptyMessage="Nie masz jeszcze rozmów. Napisz do studia z jego strony na mapie."
        emptyAction={
          <Button asChild variant="secondary" size="sm">
            <Link href="/">Szukaj studia</Link>
          </Button>
        }
        threadAction={(conversation) => (
          <Button asChild variant="ghost" size="sm" icon={Store}>
            <Link href={`/studio/${conversation.studioId}`}>Profil studia</Link>
          </Button>
        )}
        // The thread scrolls inside: the inbox fills the screen below the account tabs.
        className="h-[calc(100dvh-17rem)] min-h-[28rem]"
      />
    </div>
  );
}
