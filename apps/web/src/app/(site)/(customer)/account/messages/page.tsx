import { Suspense } from 'react';
import type { Metadata } from 'next';
import { MyMessagesView } from '@/features/chat';

export const metadata: Metadata = { title: 'Wiadomości' };

export default function MyMessagesPage() {
  return (
    // The open conversation comes from useSearchParams, which needs a Suspense boundary.
    <Suspense>
      <MyMessagesView />
    </Suspense>
  );
}
