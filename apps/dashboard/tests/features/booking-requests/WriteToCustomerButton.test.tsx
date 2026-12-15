import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ApiError } from '@detaileed/api-client';
import { ToastProvider } from '@detaileed/ui';

const navigate = vi.fn();
const openConversation = vi.fn();

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));
vi.mock('@/features/studios', () => ({ useStudio: () => ({ selectedStudio: { studioId: 'studio-1' } }) }));
vi.mock('@detaileed/chat', () => ({
  useOpenCustomerConversation: () => ({ mutateAsync: openConversation, isPending: false }),
}));

const { WriteToCustomerButton } = await import('@/features/booking-requests/components/WriteToCustomerButton');

const wrapper = ({ children }: { children: ReactNode }) => <ToastProvider>{children}</ToastProvider>;

beforeEach(() => {
  navigate.mockReset();
  openConversation.mockReset();
});

describe('WriteToCustomerButton', () => {
  it("opens the conversation with the request's customer in the studio's messages", async () => {
    openConversation.mockResolvedValue({ id: 'conversation-1' });
    render(<WriteToCustomerButton requestId="r1" />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Napisz do klienta' }));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: '/s/$studioId/messages',
        params: { studioId: 'studio-1' },
        search: { conversation: 'conversation-1' },
      }),
    );
    expect(openConversation).toHaveBeenCalledWith('r1');
  });

  it("says why when the customer can't be written to", async () => {
    openConversation.mockRejectedValue(
      new ApiError(404, {
        code: 'CHAT_NO_CONTACT',
        detail: 'Rozmowę można rozpocząć tylko z klientem, który wysłał prośbę o rezerwację.',
      }),
    );
    render(<WriteToCustomerButton requestId="r1" />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: 'Napisz do klienta' }));
    expect(
      await screen.findByText('Rozmowę można rozpocząć tylko z klientem, który wysłał prośbę o rezerwację.'),
    ).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });
});
