'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError } from '@detaileed/api-client';
import { useOpenStudioConversation } from '@detaileed/chat';
import { getApiErrorMessage } from '@detaileed/domain/apiErrors';
import { Alert, Button, LoadingSpinner } from '@detaileed/ui';
import { messagesPath } from '@/features/chat/model/paths';

/**
 * Starts (or finds) the conversation with a studio from `?studio=`, then opens it in place of that parameter. Shows
 * why it can't, with a way to fix it when the customer lacks contact details.
 */
export function OpenStudioConversation({ studioId }: { studioId: string }) {
  const router = useRouter();
  const { mutate, error, isPending } = useOpenStudioConversation();

  useEffect(() => {
    mutate(studioId, { onSuccess: (conversation) => router.replace(messagesPath(conversation.id), { scroll: false }) });
  }, [studioId, mutate, router]);

  if (isPending) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <LoadingSpinner size={16} /> Otwieranie rozmowy…
      </p>
    );
  }
  if (!error) return null;
  const needsProfile = error instanceof ApiError && error.code === 'CHAT_PROFILE_REQUIRED';
  return (
    <Alert
      tone={needsProfile ? 'warning' : 'danger'}
      title="Nie można rozpocząć rozmowy"
      action={
        needsProfile && (
          <Button asChild variant="secondary" size="sm">
            <Link href="/account">Uzupełnij dane</Link>
          </Button>
        )
      }
    >
      {getApiErrorMessage(error, 'Spróbuj ponownie za chwilę.')}
    </Alert>
  );
}
