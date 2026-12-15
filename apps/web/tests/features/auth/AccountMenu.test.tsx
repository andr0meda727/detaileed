import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

type Listener = (event: string, session: object | null) => void;
let listener: Listener = () => {};
const signOut = vi.fn().mockResolvedValue({ error: null });
const push = vi.fn();
const refresh = vi.fn();

vi.mock('@/shared/lib/supabase/client', () => ({
  getSupabase: () => ({
    auth: {
      signOut,
      onAuthStateChange: (fn: Listener) => {
        listener = fn;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
const chat = vi.hoisted(() => ({ unreadCount: 0, signedIn: [] as boolean[] }));
vi.mock('@/features/chat', () => ({
  messagesPath: () => '/account/messages',
  useCustomerChat: (signedIn: boolean) => {
    chat.signedIn.push(signedIn);
    return { unreadCount: signedIn ? chat.unreadCount : 0 };
  },
}));

const { AccountMenu } = await import('@/features/auth/components/AccountMenu');

describe('AccountMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chat.unreadCount = 0;
    chat.signedIn = [];
    // jsdom has no ResizeObserver; the Radix menu measures its trigger with one.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  it('offers sign-in and sign-up links to a guest', () => {
    render(<AccountMenu />);
    act(() => listener('INITIAL_SESSION', null));
    expect(screen.getByRole('link', { name: 'Zaloguj się' })).toHaveAttribute('href', '/sign-in');
    expect(screen.getByRole('link', { name: 'Załóż konto' })).toHaveAttribute('href', '/sign-up');
    // No live chat for a guest.
    expect(chat.signedIn).not.toContain(true);
  });

  it('shows unread messages and links to them once signed in', async () => {
    chat.unreadCount = 3;
    render(<AccountMenu />);
    act(() => listener('SIGNED_IN', { user: {} }));
    const trigger = screen.getByRole('button', { name: /Moje konto/ });
    expect(trigger).toContainElement(screen.getByLabelText('Nieprzeczytane: 3'));
    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: /Wiadomości/ }));
    expect(push).toHaveBeenCalledWith('/account/messages');
  });

  it('opens a menu with the account and sign-out once signed in', async () => {
    render(<AccountMenu />);
    act(() => listener('SIGNED_IN', { user: {} }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Moje konto' }), { key: 'Enter' });

    fireEvent.click(await screen.findByRole('menuitem', { name: 'Moje konto' }));
    expect(push).toHaveBeenCalledWith('/account');

    fireEvent.keyDown(screen.getByRole('button', { name: 'Moje konto' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Wyloguj' }));
    await waitFor(() => expect(signOut).toHaveBeenCalled());
    expect(push).toHaveBeenLastCalledWith('/');
  });
});
