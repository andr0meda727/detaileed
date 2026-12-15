import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { MessagesView } from '@/features/chat';

export const Route = createFileRoute('/_signed-in/s/$studioId/messages')({
  // The open conversation lives in the URL, so a link can open it.
  validateSearch: z.object({
    conversation: z.string().optional().catch(undefined),
  }),
  component: MessagesView,
});
