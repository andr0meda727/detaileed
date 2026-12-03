import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ApiError, type ReviewableVisitDto } from '@detaileed/api-client';
import { ToastProvider } from '@detaileed/ui';
import type { MyVisit } from '@/features/account/model/visits';

const completed: MyVisit = {
  id: 'b1',
  studioId: 's1',
  studioName: 'Detail London',
  timeZone: 'Europe/London',
  scheduledAt: '2026-11-20T09:00:00Z',
  endsAt: '2026-11-20T11:30:00Z',
  completedAt: '2026-11-20T11:40:00Z',
  status: 'Completed',
  totalPrice: 349.5,
  vehicle: { licensePlate: 'KR 12345', brand: 'Volvo', model: 'XC60', size: 'Large' },
  services: ['Mycie premium', 'Pranie tapicerki'],
};
const reviewable: ReviewableVisitDto = {
  bookingId: 'b1',
  studioId: 's1',
  studioName: 'Detail London',
  completedAt: '2026-11-20T11:40:00Z',
  reviewableUntil: '2027-02-18T11:40:00Z',
};

const submit = vi.fn();
let visitResult: { isLoading: boolean; data?: MyVisit; error?: unknown; refetch?: () => void };
let pending: ReviewableVisitDto[];
vi.mock('@/features/account/api/me', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/account/api/me')>()),
  useMyVisit: () => visitResult,
  usePendingReviews: () => ({ data: pending }),
  useSubmitReview: () => ({ mutate: submit, isPending: false }),
}));

const { VisitDetails } = await import('@/features/account/components/VisitDetails');
const wrapper = ({ children }: { children: ReactNode }) => <ToastProvider>{children}</ToastProvider>;
const show = () => render(<VisitDetails id="b1" />, { wrapper });

describe('VisitDetails', () => {
  beforeEach(() => {
    visitResult = { isLoading: false, data: completed };
    pending = [reviewable];
    submit.mockReset();
  });

  it('shows the visit in the studio time zone with what was done and the final price', () => {
    show();
    expect(screen.getByRole('link', { name: 'Wszystkie wizyty' })).toHaveAttribute('href', '/account/visits');
    expect(screen.getByRole('link', { name: 'Detail London' })).toHaveAttribute('href', '/studio/s1');
    expect(screen.getAllByText('Zakończona')).toHaveLength(2); // the badge and the row's label
    expect(screen.getByText('pt., 20 listopada 2026')).toBeInTheDocument();
    expect(screen.getByText('09:00–11:30')).toBeInTheDocument();
    expect(screen.getByText('2 godz. 30 min')).toBeInTheDocument();
    expect(screen.getByText('Wykonane usługi')).toBeInTheDocument();
    expect(screen.getByText('Pranie tapicerki')).toBeInTheDocument();
    expect(screen.getByText('Volvo XC60')).toBeInTheDocument();
    expect(screen.getByText('Cena końcowa')).toBeInTheDocument();
    expect(screen.getByText('349,50 zł')).toBeInTheDocument();
    expect(screen.getByText('20 listopada 2026 11:40')).toBeInTheDocument();
  });

  it('opens the review form from the prompt and sends the review for this visit', () => {
    show();
    expect(screen.queryByRole('button', { name: 'Wyślij opinię' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Wystaw opinię' }));
    fireEvent.click(screen.getByRole('radio', { name: '5 na 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wyślij opinię' }));
    expect(submit).toHaveBeenCalledWith({ bookingId: 'b1', rating: 5, comment: null }, expect.anything());
  });

  it('offers no review for a visit that is not waiting for one', () => {
    pending = [];
    show();
    expect(screen.queryByRole('button', { name: 'Wystaw opinię' })).not.toBeInTheDocument();
  });

  it('shows when a cancelled visit was cancelled, without a review prompt', () => {
    visitResult = {
      isLoading: false,
      data: { ...completed, status: 'Cancelled', completedAt: '2026-11-19T08:00:00Z' },
    };
    show();
    expect(screen.getAllByText('Anulowana')).toHaveLength(2);
    expect(screen.getByText('19 listopada 2026 08:00')).toBeInTheDocument();
    expect(screen.getByText('Usługi')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Wystaw opinię' })).not.toBeInTheDocument();
  });

  it("says when the visit doesn't exist or isn't the customer's", () => {
    visitResult = { isLoading: false, error: new ApiError(404, { code: 'BOOKING_NOT_FOUND' }) };
    show();
    expect(screen.getByText('Nie znaleziono wizyty')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Wszystkie wizyty' })).toBeInTheDocument();
  });

  it('offers a retry when the visit fails to load', () => {
    const refetch = vi.fn();
    visitResult = { isLoading: false, error: new ApiError(500), refetch };
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));
    expect(refetch).toHaveBeenCalled();
  });
});
