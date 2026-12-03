import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { MyVisit } from '@/features/account/model/visits';

const visit: MyVisit = {
  id: 'b1',
  studioId: 's1',
  studioName: 'Detail London',
  // Not Warsaw: in November London is UTC+0, Warsaw UTC+1, so the hours show whose zone is used.
  timeZone: 'Europe/London',
  scheduledAt: '2026-11-20T09:00:00Z',
  endsAt: '2026-11-20T11:30:00Z',
  completedAt: '2026-11-20T11:40:00Z',
  status: 'Completed',
  totalPrice: 349.5,
  vehicle: { licensePlate: 'KR 12345', brand: 'Volvo', model: 'XC60', size: 'Large' },
  services: ['Mycie premium', 'Pranie tapicerki'],
};

let result: { isLoading: boolean; isError?: boolean; data?: { items: MyVisit[]; totalPages: number } };
vi.mock('@/features/account/api/me', () => ({ useMyVisits: () => result }));

const { MyVisitsView } = await import('@/features/account/components/MyVisitsView');

describe('MyVisitsView', () => {
  beforeEach(() => {
    result = {
      isLoading: false,
      data: {
        totalPages: 1,
        items: [
          visit,
          { ...visit, id: 'b2', status: 'Scheduled', completedAt: null, totalPrice: null, studioName: null },
          { ...visit, id: 'b3', status: 'Cancelled' },
        ],
      },
    };
  });

  it('shows each visit with its studio, status, time in the studio zone, car and price', () => {
    render(<MyVisitsView />);
    const [done, planned, cancelled] = screen.getAllByRole('listitem');

    const studio = within(done).getByRole('link', { name: 'Detail London' });
    expect(studio).toHaveAttribute('href', '/studio/s1');
    expect(within(done).getByText('Zakończona')).toBeInTheDocument();
    expect(within(done).getByText('pt., 20 listopada 2026')).toBeInTheDocument();
    expect(within(done).getByText('09:00–11:30')).toBeInTheDocument();
    expect(within(done).getByText('Mycie premium, Pranie tapicerki')).toBeInTheDocument();
    expect(within(done).getByText('Volvo XC60')).toBeInTheDocument();
    expect(within(done).getByText('KR 12345')).toBeInTheDocument();
    expect(within(done).getByText('Duże')).toBeInTheDocument();
    expect(within(done).getByText('349,50 zł')).toBeInTheDocument();
    expect(within(done).getByRole('link', { name: /Szczegóły/ })).toHaveAttribute('href', '/account/visits/b1');

    expect(within(planned).getByText('Zaplanowana')).toBeInTheDocument();
    expect(within(planned).getByRole('link', { name: 'Studio' })).toBeInTheDocument();
    expect(within(planned).getByText('—')).toBeInTheDocument();
    expect(within(cancelled).getByText('Anulowana')).toBeInTheDocument();
  });

  it('says when there are no visits yet', () => {
    result = { isLoading: false, data: { items: [], totalPages: 0 } };
    render(<MyVisitsView />);
    expect(screen.getByText(/Nie masz jeszcze wizyt/)).toBeInTheDocument();
  });

  it('offers a retry when the visits fail to load', () => {
    result = { isLoading: false, isError: true };
    render(<MyVisitsView />);
    expect(screen.getByRole('alert')).toHaveTextContent('Nie udało się wczytać wizyt');
    expect(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeInTheDocument();
  });
});
