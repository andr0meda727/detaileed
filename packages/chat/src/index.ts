/** The chat between customers and studios, shared by the customer site (customer side) and the dashboard (studio side). */
export {
  MAX_MESSAGE_LENGTH,
  otherPartyName,
  toChatMessage,
  toConversation,
  type ChatMessage,
  type ChatSide,
  type Conversation,
  type MessagePage,
  type OutgoingMessage,
} from './model/types';
export { chatKeys } from './api/endpoints';
export {
  CONVERSATIONS_PAGE_SIZE,
  MESSAGES_PAGE_SIZE,
  useConversation,
  useConversations,
  useMarkRead,
  useMessages,
  useOpenCustomerConversation,
  useOpenStudioConversation,
  useSendMessage,
  useUnreadCount,
} from './api/queries';
export { useChatLive } from './api/live';
export { ChatInbox, type ChatInboxProps } from './components/ChatInbox';
export { ChatThread, type ChatThreadProps } from './components/ChatThread';
export { UnreadBadge } from './components/UnreadBadge';
