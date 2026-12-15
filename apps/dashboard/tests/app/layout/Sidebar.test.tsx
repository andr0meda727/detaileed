import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from '@tanstack/react-router';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Sidebar } from '@/app/layout/Sidebar';

const studios = [
  {
    studioId: 'owned',
    name: 'Połysk Detailing',
    role: 'Owner',
    address: 'Warszawa, Mokotów',
    timeZone: 'Europe/Warsaw',
  },
  { studioId: 'staff', name: 'Lśnij', role: 'Employee', address: null, timeZone: 'Europe/Warsaw' },
];
const state = vi.hoisted(() => ({
  studioIndex: 0,
  pending: 3 as number | undefined,
  unread: 2 as number | undefined,
}));

vi.mock('@/features/studios', () => ({
  useStudio: () => ({ selectedStudio: studios[state.studioIndex] }),
  useStudios: () => ({ data: studios }),
}));
vi.mock('@/features/booking-requests', () => ({
  usePendingRequestsCount: () => ({ data: state.pending }),
}));
vi.mock('@/features/chat', () => ({
  useUnreadMessagesCount: () => ({ data: state.unread }),
}));

beforeEach(() => {
  state.studioIndex = 0;
  state.pending = 3;
  state.unread = 2;
  // jsdom has no ResizeObserver; Radix menus measure their trigger with one.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

function renderSidebar(path = '/s/owned/tasks', props: Partial<React.ComponentProps<typeof Sidebar>> = {}) {
  const onLogout = vi.fn();
  const rootRoute = createRootRoute({
    component: () => (
      <Sidebar
        studioId={state.studioIndex === 0 ? 'owned' : 'staff'}
        onLogout={onLogout}
        userEmail="a@b.pl"
        {...props}
      />
    ),
  });
  const router = createRouter({ routeTree: rootRoute, history: createMemoryHistory({ initialEntries: [path] }) });
  render(<RouterProvider router={router} />);
  return { onLogout, router };
}

function openMenu(trigger: HTMLElement) {
  fireEvent.keyDown(trigger, { key: 'Enter' });
  return screen.findByRole('menu');
}

describe('Sidebar', () => {
  it('lists the studio screens and marks the current one', async () => {
    renderSidebar();
    const nav = await screen.findByRole('navigation', { name: 'Studio' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Panel główny',
      'Rezerwacje',
      'Zapytania3',
      'Wiadomości2',
      'Grafik',
      'Klienci',
      'Zespół',
      'Magazyn',
      'Raporty',
    ]);
    expect(within(nav).getByRole('link', { name: 'Rezerwacje' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: /Panel główny/ })).not.toHaveAttribute('aria-current');
    expect(screen.getByLabelText('3 oczekujących')).toBeInTheDocument();
    expect(screen.getByLabelText('2 nieprzeczytanych')).toBeInTheDocument();
  });

  it('hides the team and report screens from employees and the badge when nothing is pending', async () => {
    state.studioIndex = 1;
    state.pending = 0;
    state.unread = 0;
    renderSidebar('/s/staff');
    const nav = await screen.findByRole('navigation', { name: 'Studio' });
    expect(within(nav).queryByRole('link', { name: 'Zespół' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Raporty' })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Zapytania' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Wiadomości' })).toBeInTheDocument();
  });

  it('switches studios and links to the studio list', async () => {
    const { router } = renderSidebar();
    const menu = await openMenu(await screen.findByRole('button', { name: /Studio: Połysk Detailing/ }));
    expect(within(menu).getByRole('menuitem', { name: 'Połysk Detailing' })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByRole('menuitem', { name: 'Wszystkie studia' })).toHaveAttribute('href', '/studios');
    const other = within(menu).getByRole('menuitem', { name: 'Lśnij' });
    expect(other).toHaveAttribute('href', '/s/staff');
    fireEvent.click(other);
    await waitFor(() => expect(router.state.location.pathname).toBe('/s/staff'));
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });

  it('offers the theme, the account and signing out in the user menu', async () => {
    const { onLogout } = renderSidebar();
    const menu = await openMenu(await screen.findByRole('button', { name: 'Menu użytkownika' }));
    expect(within(menu).getByRole('radiogroup', { name: 'Motyw' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Moje konto' })).toHaveAttribute(
      'href',
      '/s/owned/settings/user',
    );
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Wyloguj' }));
    expect(onLogout).toHaveBeenCalledOnce();
  });

  it('closes the phone drawer with Escape', async () => {
    const onClose = vi.fn();
    renderSidebar('/s/owned', { isOpen: true, onClose });
    await screen.findByRole('navigation', { name: 'Studio' });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
