import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type ConversationDto, type MessageDto } from '@detaileed/api-client';
import { ChatInbox } from '../../src/components/ChatInbox';

const api = vi.hoisted(() => ({
  getApiConversations: vi.fn(),
  getApiConversationsIdMessages: vi.fn(),
  postApiConversationsIdMessages: vi.fn(),
  postApiConversationsIdRead: vi.fn(),
  getApiConversationsUnreadCount: vi.fn(),
}));
vi.mock('@detaileed/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@detaileed/api-client')>()),
  ...api,
}));

const TZ = 'Europe/Warsaw';
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

const conversation = (over: Partial<ConversationDto> = {}): ConversationDto => ({
  id: 'c1',
  studioId: 's1',
  studioName: 'Auto Spa',
  customerName: 'Marta Zielińska',
  lastMessageAt: minutesAgo(5),
  lastMessagePreview: 'Czy mogę przyjechać wcześniej?',
  unreadCount: 1,
  otherSideReadUpTo: minutesAgo(30),
  ...over,
});

const message = (id: string, side: MessageDto['side'], sentAt: string, body: string): MessageDto => ({
  id,
  conversationId: 'c1',
  side,
  body,
  sentAt,
  clientMessageId: `client-${id}`,
});

function renderInbox(selectedId: string | null, onSelect = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  render(
    <ChatInbox side="Studio" selectedId={selectedId} onSelect={onSelect} timeZone={TZ} emptyMessage="Brak rozmów." />,
    { wrapper },
  );
  return onSelect;
}

beforeEach(() => {
  // Midday, so "40 minutes ago" is still today.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-14T11:00:00Z'));
  api.getApiConversations.mockResolvedValue({ items: [conversation()], page: 1, totalPages: 1 });
  api.getApiConversationsIdMessages.mockResolvedValue({
    items: [
      message('m2', 'Customer', minutesAgo(5), 'Czy mogę przyjechać wcześniej?'),
      message('m1', 'Studio', minutesAgo(40), 'Zapraszamy w piątek.'),
    ],
    nextCursor: null,
  });
  api.postApiConversationsIdRead.mockResolvedValue(undefined);
  api.getApiConversationsUnreadCount.mockResolvedValue({ count: 0 });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('ChatInbox', () => {
  it('lists conversations with what is unread and opens one', async () => {
    const onSelect = renderInbox(null);
    const row = await screen.findByRole('button', { name: /Marta Zielińska/ });
    expect(within(row).getByLabelText('Nieprzeczytane: 1')).toBeInTheDocument();
    expect(screen.getByText('Wybierz rozmowę z listy.')).toBeInTheDocument();
    fireEvent.click(row);
    expect(onSelect).toHaveBeenCalledWith('c1');
  });

  it('says how to start when there is no conversation', async () => {
    api.getApiConversations.mockResolvedValue({ items: [], page: 1, totalPages: 0 });
    renderInbox(null);
    expect(await screen.findByText('Brak rozmów.')).toBeInTheDocument();
  });

  it("shows the thread with today's heading and the receipt, and reads the unread message", async () => {
    renderInbox('c1');
    const log = await screen.findByRole('log');
    expect(within(log).getByText('Zapraszamy w piątek.')).toBeInTheDocument();
    expect(within(log).getByText('Dziś')).toBeInTheDocument();
    // The studio's message was sent before the customer's receipt.
    expect(within(log).getByText('· Przeczytano')).toBeInTheDocument();
    await waitFor(() => expect(api.postApiConversationsIdRead).toHaveBeenCalledWith('c1', { upToMessageId: 'm2' }));
  });

  it('sends with Enter, keeps a failed message and retries it with the same id', async () => {
    api.postApiConversationsIdMessages.mockRejectedValueOnce(new ApiError(429));
    renderInbox('c1');
    const field = await screen.findByRole('textbox', { name: 'Wiadomość do: Marta Zielińska' });
    fireEvent.change(field, { target: { value: 'Tak, od 8:00.' } });
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
    expect(api.postApiConversationsIdMessages).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });

    expect(await screen.findByText('Za dużo wiadomości naraz, spróbuj za chwilę.')).toBeInTheDocument();
    expect(field).toHaveValue('');
    const [, first] = api.postApiConversationsIdMessages.mock.calls[0];
    expect(first.body).toBe('Tak, od 8:00.');

    api.postApiConversationsIdMessages.mockResolvedValueOnce(
      message('m3', 'Studio', new Date().toISOString(), 'Tak, od 8:00.'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ponów' }));
    await waitFor(() => expect(screen.queryByText('Ponów')).not.toBeInTheDocument());
    const [, retried] = api.postApiConversationsIdMessages.mock.calls[1];
    expect(retried.clientMessageId).toBe(first.clientMessageId);
    expect(screen.getAllByText('Tak, od 8:00.')).toHaveLength(1);
  });

  it("won't send an empty or too long message", async () => {
    renderInbox('c1');
    const field = await screen.findByRole('textbox', { name: 'Wiadomość do: Marta Zielińska' });
    const send = screen.getByRole('button', { name: 'Wyślij' });
    expect(send).toBeDisabled();
    fireEvent.change(field, { target: { value: 'x'.repeat(2001) } });
    expect(send).toBeDisabled();
    expect(screen.getByText('Wiadomość może mieć najwyżej 2000 znaków.')).toBeInTheDocument();
  });

  it('says when the conversation is gone', async () => {
    api.getApiConversationsIdMessages.mockRejectedValue(new ApiError(404, { code: 'CONVERSATION_NOT_FOUND' }));
    renderInbox('missing');
    expect(await screen.findByText('Nie znaleziono tej rozmowy.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
