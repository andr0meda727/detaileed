import { useChatLive, useUnreadCount } from '@detaileed/chat';

export { MessagesView } from './components/MessagesView';

/** Unread messages from customers in the current studio, for the sidebar badge. */
export const useUnreadMessagesCount = () => useUnreadCount('Studio');

/**
 * Keeps the studio's chat live while its screens are open: new messages, read receipts and the sidebar badge change
 * without a refresh. A new studio opens a new connection, watching that studio.
 */
export const useStudioChatLive = (studioId: string) => useChatLive('Studio', { studioId });
