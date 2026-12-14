import { useUnreadCount } from '@detaileed/chat';

export { MessagesView } from './components/MessagesView';

/** Unread messages from customers in the current studio, for the sidebar badge. */
export const useUnreadMessagesCount = () => useUnreadCount('Studio');
