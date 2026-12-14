import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const router = { push: vi.fn() };
const session = vi.hoisted(() => ({ current: null as null | { access_token: string } }));

vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/shared/lib/supabase/client', () => ({
  getSupabase: () => ({ auth: { getSession: async () => ({ data: { session: session.current } }) } }),
}));

const { WriteToStudioButton } = await import('@/features/studio/components/WriteToStudioButton');

beforeEach(() => {
  router.push.mockReset();
  session.current = null;
});

describe('WriteToStudioButton', () => {
  it("opens the conversation with the studio in the customer's messages", async () => {
    session.current = { access_token: 't' };
    render(<WriteToStudioButton studioId="s1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Napisz wiadomość' }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/account/messages?studio=s1'));
  });

  it('sends someone signed out to sign in first, and back to the conversation', async () => {
    render(<WriteToStudioButton studioId="s1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Napisz wiadomość' }));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith(`/sign-in?next=${encodeURIComponent('/account/messages?studio=s1')}`),
    );
  });
});
