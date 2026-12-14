import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ApiError } from '@detaileed/api-client';

const router = { push: vi.fn(), replace: vi.fn() };
let search = new URLSearchParams();
const open = vi.hoisted(() => ({
  mutate: vi.fn(),
  state: { isPending: false, error: null as unknown },
}));
const inboxProps = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));

vi.mock('next/navigation', () => ({ useRouter: () => router, useSearchParams: () => search }));
vi.mock('@detaileed/chat', () => ({
  useOpenStudioConversation: () => ({ mutate: open.mutate, ...open.state }),
  ChatInbox: (props: Record<string, unknown>) => {
    inboxProps.current = props;
    return <div>inbox</div>;
  },
}));

const { MyMessagesView } = await import('@/features/chat/components/MyMessagesView');

beforeEach(() => {
  vi.clearAllMocks();
  search = new URLSearchParams();
  open.state = { isPending: false, error: null };
});

describe('MyMessagesView', () => {
  it('shows the customer side with the conversation from the URL, and keeps a picked one there', () => {
    search = new URLSearchParams('conversation=c1');
    render(<MyMessagesView />);
    expect(inboxProps.current).toMatchObject({ side: 'Customer', selectedId: 'c1' });
    (inboxProps.current!.onSelect as (id: string | null) => void)('c2');
    expect(router.push).toHaveBeenCalledWith('/account/messages?conversation=c2', { scroll: false });
    expect(open.mutate).not.toHaveBeenCalled();
  });

  it('opens the conversation with a studio from ?studio= and replaces the parameter', async () => {
    search = new URLSearchParams('studio=s1');
    open.mutate.mockImplementation((_: string, options: { onSuccess: (c: { id: string }) => void }) =>
      options.onSuccess({ id: 'c9' }),
    );
    render(<MyMessagesView />);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/account/messages?conversation=c9', { scroll: false }),
    );
    expect(open.mutate.mock.calls[0][0]).toBe('s1');
  });

  it('asks for contact details first when the profile is missing', () => {
    search = new URLSearchParams('studio=s1');
    open.state = {
      isPending: false,
      error: new ApiError(400, {
        code: 'CHAT_PROFILE_REQUIRED',
        detail: 'Uzupełnij swoje dane kontaktowe, zanim napiszesz do studia.',
      }),
    };
    render(<MyMessagesView />);
    expect(screen.getByText('Uzupełnij swoje dane kontaktowe, zanim napiszesz do studia.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Uzupełnij dane' })).toHaveAttribute('href', '/account');
  });
});
