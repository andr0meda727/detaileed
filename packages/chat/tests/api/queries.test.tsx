import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider, type InfiniteData } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConversationDto, MessageDto } from '@detaileed/api-client';
import type { ConversationPage } from '../../src/api/cache';
import { chatKeys } from '../../src/api/endpoints';
import { applyConversationRead, applyMessageReceived } from '../../src/api/live';
import {
  useConversation,
  useMarkRead,
  useMessages,
  useOpenStudioConversation,
  useSendMessage,
} from '../../src/api/queries';
import type { MessagePage } from '../../src/model/types';

const api = vi.hoisted(() => ({
  getApiMeConversations: vi.fn(),
  getApiMeConversationsIdMessages: vi.fn(),
  postApiMeConversationsIdMessages: vi.fn(),
  postApiMeConversationsIdRead: vi.fn(),
  postApiMeConversations: vi.fn(),
}));
vi.mock('@detaileed/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@detaileed/api-client')>()),
  ...api,
}));

const conversationDto = (over: Partial<ConversationDto> = {}): ConversationDto => ({
  id: 'c1',
  studioId: 's1',
  studioName: 'Auto Spa',
  customerName: 'Marta',
  lastMessageAt: '2026-12-14T09:00:00Z',
  lastMessagePreview: 'Dzień dobry',
  unreadCount: 2,
  otherSideReadUpTo: null,
  ...over,
});

const messageDto = (id: string, sentAt: string, over: Partial<MessageDto> = {}): MessageDto => ({
  id,
  conversationId: 'c1',
  side: 'Studio',
  body: `wiadomość ${id}`,
  sentAt,
  clientMessageId: `client-${id}`,
  ...over,
});

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  api.getApiMeConversations.mockResolvedValue({ items: [conversationDto()], page: 1, totalPages: 1 });
  api.getApiMeConversationsIdMessages.mockResolvedValue({
    items: [messageDto('m1', '2026-12-14T09:00:00Z')],
    nextCursor: null,
  });
});
afterEach(() => vi.clearAllMocks());

const messageIds = () =>
  queryClient
    .getQueryData<InfiniteData<MessagePage>>(chatKeys.messages('Customer', 'c1'))
    ?.pages.flatMap((p) => p.items.map((m) => m.id));
const listed = () =>
  queryClient.getQueryData<InfiniteData<ConversationPage>>(chatKeys.list('Customer'))?.pages[0].items[0];

async function loadThread() {
  const { result } = renderHook(
    () => ({ messages: useMessages('Customer', 'c1'), conversation: useConversation('Customer', 'c1') }),
    {
      wrapper,
    },
  );
  await waitFor(() => expect(result.current.conversation).not.toBeNull());
  await waitFor(() => expect(result.current.messages.isSuccess).toBe(true));
  return result;
}

describe('chat queries', () => {
  it('adds a sent message to the thread', async () => {
    await loadThread();
    api.postApiMeConversationsIdMessages.mockResolvedValue(
      messageDto('m2', '2026-12-14T09:05:00Z', { side: 'Customer', clientMessageId: 'k1' }),
    );
    const { result } = renderHook(() => useSendMessage('Customer'), { wrapper });
    await act(() => result.current.mutateAsync({ conversationId: 'c1', body: 'Hej', clientMessageId: 'k1' }));
    expect(api.postApiMeConversationsIdMessages).toHaveBeenCalledWith('c1', { body: 'Hej', clientMessageId: 'k1' });
    expect(messageIds()).toEqual(['m2', 'm1']);
  });

  it('clears the unread count once read', async () => {
    await loadThread();
    expect(listed()?.unreadCount).toBe(2);
    const { result } = renderHook(() => useMarkRead('Customer'), { wrapper });
    await act(() => result.current.mutateAsync({ conversationId: 'c1', upToMessageId: 'm1' }));
    expect(api.postApiMeConversationsIdRead).toHaveBeenCalledWith('c1', { upToMessageId: 'm1' });
    expect(listed()?.unreadCount).toBe(0);
  });

  it("knows a conversation that was just opened, before it's listed", async () => {
    api.getApiMeConversations.mockResolvedValue({ items: [], page: 1, totalPages: 0 });
    api.postApiMeConversations.mockResolvedValue(conversationDto({ id: 'new', lastMessageAt: null, unreadCount: 0 }));
    const { result } = renderHook(
      () => ({ open: useOpenStudioConversation(), conversation: useConversation('Customer', 'new') }),
      { wrapper },
    );
    expect(result.current.conversation).toBeNull();
    await act(() => result.current.open.mutateAsync('s1'));
    expect(api.postApiMeConversations).toHaveBeenCalledWith({ studioId: 's1' });
    await waitFor(() => expect(result.current.conversation?.studioName).toBe('Auto Spa'));
  });
});

describe('live events', () => {
  it('adds a pushed message once and refreshes the inbox', async () => {
    await loadThread();
    const pushed = messageDto('m3', '2026-12-14T09:10:00Z');
    act(() => {
      applyMessageReceived(queryClient, 'Customer', pushed);
      applyMessageReceived(queryClient, 'Customer', pushed);
    });
    expect(messageIds()).toEqual(['m3', 'm1']);
    // Read again (each push restarts the refetch).
    await waitFor(() => expect(api.getApiMeConversations.mock.calls.length).toBeGreaterThan(1));
  });

  it("shows the other side's receipt, and refreshes counts after this side read elsewhere", async () => {
    await loadThread();
    act(() => applyConversationRead(queryClient, 'Customer', { conversationId: 'c1', side: 'Studio', upTo: 'T' }));
    expect(listed()?.otherSideReadUpTo).toBe('T');
    expect(api.getApiMeConversations).toHaveBeenCalledTimes(1);
    act(() => applyConversationRead(queryClient, 'Customer', { conversationId: 'c1', side: 'Customer', upTo: 'T' }));
    await waitFor(() => expect(api.getApiMeConversations).toHaveBeenCalledTimes(2));
  });
});
