import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { postApiConversations, postApiMeConversations } from '@detaileed/api-client';
import { toChatMessage, toConversation, type ChatSide, type Conversation, type MessagePage } from '../model/types';
import { addMessageToCache, refreshInbox, updateConversation, type ConversationPage } from './cache';
import { CHAT_ENDPOINTS, chatKeys } from './endpoints';

export const CONVERSATIONS_PAGE_SIZE = 20;
export const MESSAGES_PAGE_SIZE = 30;

// The chat screens show these errors themselves (next to the message, or with a link that fixes them).
const meta = { skipGlobalError: true };

/** The side's conversations with at least one message, the newest first; more pages load on demand. */
export function useConversations(side: ChatSide) {
  return useInfiniteQuery({
    queryKey: chatKeys.list(side),
    queryFn: async ({ pageParam, signal }): Promise<ConversationPage> => {
      const res = await CHAT_ENDPOINTS[side].list({ Page: pageParam, PageSize: CONVERSATIONS_PAGE_SIZE }, { signal });
      return { items: res.items.map(toConversation), page: pageParam, totalPages: Number(res.totalPages ?? 0) };
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/**
 * Unread messages across the side's conversations, for the navigation badge. The live connection refreshes it; the
 * check every minute covers a connection that is down.
 */
export function useUnreadCount(side: ChatSide, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: chatKeys.unreadCount(side),
    queryFn: async ({ signal }) => Number((await CHAT_ENDPOINTS[side].unreadCount({ signal })).count),
    refetchInterval: 60_000,
    staleTime: 30_000,
    enabled: options.enabled ?? true,
  });
}

/**
 * A conversation by id: from the list, or one just opened (the list shows a conversation only once someone wrote).
 * Null when neither has it, e.g. after a reload on a conversation nobody has written in yet.
 */
export function useConversation(side: ChatSide, id: string | null): Conversation | null {
  const { data: list } = useConversations(side);
  const { data: opened } = useQuery<Conversation | null>({
    queryKey: chatKeys.conversation(side, id ?? ''),
    // Only ever filled by opening a conversation; nothing to fetch.
    queryFn: () => null,
    enabled: false,
    staleTime: Infinity,
  });
  if (!id) return null;
  return list?.pages.flatMap((p) => p.items).find((c) => c.id === id) ?? opened ?? null;
}

/** A conversation's messages, newest first; `fetchNextPage` loads older ones. */
export function useMessages(side: ChatSide, conversationId: string) {
  return useInfiniteQuery({
    queryKey: chatKeys.messages(side, conversationId),
    queryFn: async ({ pageParam, signal }): Promise<MessagePage> => {
      const res = await CHAT_ENDPOINTS[side].messages(
        conversationId,
        { Cursor: pageParam ?? undefined, Limit: MESSAGES_PAGE_SIZE },
        { signal },
      );
      return { items: res.items.map(toChatMessage), nextCursor: res.nextCursor };
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
}

/**
 * Sends a message. The caller makes `clientMessageId` once per message and passes it again on a retry, so the API
 * saves it only once.
 */
export function useSendMessage(side: ChatSide) {
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: async (v: { conversationId: string; body: string; clientMessageId: string }) =>
      toChatMessage(
        await CHAT_ENDPOINTS[side].send(v.conversationId, { body: v.body, clientMessageId: v.clientMessageId }),
      ),
    onSuccess: (message) => {
      addMessageToCache(queryClient, side, message);
      return refreshInbox(queryClient, side);
    },
  });
}

/** Marks everything up to a message as read by this side; the other side gets the receipt live. */
export function useMarkRead(side: ChatSide) {
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: (v: { conversationId: string; upToMessageId: string }) =>
      CHAT_ENDPOINTS[side].markRead(v.conversationId, { upToMessageId: v.upToMessageId }),
    onSuccess: (_, v) => {
      updateConversation(queryClient, side, v.conversationId, (c) => ({ ...c, unreadCount: 0 }));
      return queryClient.invalidateQueries({ queryKey: chatKeys.unreadCount(side) });
    },
  });
}

/** Keeps an opened conversation in the cache, so its thread has a name before the first message lists it. */
function useOpen<TVariables>(side: ChatSide, open: (variables: TVariables) => Promise<Conversation>) {
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: open,
    onSuccess: (conversation) => queryClient.setQueryData(chatKeys.conversation(side, conversation.id), conversation),
  });
}

/** A customer opens (or gets back) their conversation with a published studio. */
export const useOpenStudioConversation = () =>
  useOpen('Customer', async (studioId: string) => toConversation(await postApiMeConversations({ studioId })));

/** Staff open (or get back) the conversation with the customer account that sent a booking request. */
export const useOpenCustomerConversation = () =>
  useOpen('Studio', async (bookingRequestId: string) =>
    toConversation(await postApiConversations({ bookingRequestId })),
  );
