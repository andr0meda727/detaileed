import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AccountNav } from '@/features/account/components/AccountNav';

let pathname = '/account/cars';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

describe('AccountNav', () => {
  it('links every account page and marks the current one', () => {
    pathname = '/account/cars';
    render(<AccountNav />);
    expect(screen.getByRole('tablist', { name: 'Konto' })).toBeInTheDocument();
    const current = screen.getByRole('tab', { name: 'Moje auta' });
    expect(current).toHaveAttribute('href', '/account/cars');
    expect(current).toHaveAttribute('aria-selected', 'true');
    expect(current).toHaveAttribute('aria-current', 'page');
    const other = screen.getByRole('tab', { name: 'Hasło' });
    expect(other).toHaveAttribute('href', '/account/security');
    expect(other).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Wizyty' })).toHaveAttribute('href', '/account/visits');
    expect(screen.getByRole('tab', { name: 'Wiadomości' })).toHaveAttribute('href', '/account/messages');
  });

  it('keeps the visits tab marked on a visit page, and the first tab off it', () => {
    pathname = '/account/visits/b1';
    render(<AccountNav />);
    const visits = screen.getByRole('tab', { name: 'Wizyty' });
    expect(visits).toHaveAttribute('aria-selected', 'true');
    expect(visits).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('tab', { name: 'Dane kontaktowe' })).toHaveAttribute('aria-selected', 'false');
  });
});
