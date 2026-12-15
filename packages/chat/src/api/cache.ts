import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { addMessage } from '../model/messages';
import type { ChatMessage, ChatSide, Conversation, MessagePage } from '../model/types';
import { chatKeys } from './endpoints';

/** One page of a side's conversation list. */
export interface ConversationPage {
  items: Conversation[];
  page: number;
  totalPages: number;
}

/** Changes a conversation wherever it is cached: in the list and as a just-opened conversation. */
export function updateConversation(
  queryClient: QueryClient,
  side: ChatSide,
  id: string,
  change: (conversation: Conversation) => Conversation,
) {
  queryClient.setQueryData<InfiniteData<ConversationPage>>(chatKeys.list(side), (data) =>
    data
      ? {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.map((c) => (c.id === id ? change(c) : c)),
          })),
        }
      : data,
  );
  queryClient.setQueryData<Conversation | null>(chatKeys.conversation(side, id), (c) => (c ? change(c) : c));
}

/** A new message (sent here or pushed live) joins its conversation's loaded messages. */
export function addMessageToCache(queryClient: QueryClient, side: ChatSide, message: ChatMessage) {
  queryClient.setQueryData<InfiniteData<MessagePage, string | null>>(
    chatKeys.messages(side, message.conversationId),
    (data) => (data ? { ...data, pages: addMessage(data.pages, message) } : data),
  );
}

/** The list's order, previews and unread counts come from the API, so new messages make it read them again. */
export const refreshInbox = (queryClient: QueryClient, side: ChatSide) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: chatKeys.list(side) }),
    queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount(side) }),
  ]);
