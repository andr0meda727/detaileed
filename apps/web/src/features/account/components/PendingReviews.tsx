'use client';

import { MessageSquareHeart } from 'lucide-react';
import { EmptyState, Skeleton } from '@detaileed/ui';
import { usePendingReviews } from '@/features/account/api/me';
import { ReviewForm } from '@/features/account/components/ReviewForm';

/** Completed visits the customer can still review (within 90 days), each with a rating form. */
export function PendingReviews() {
  const { data, isLoading } = usePendingReviews();
  if (isLoading) return <Skeleton width="100%" height="200px" className="rounded-lg" />;
  if (!data?.length) {
    return (
      <EmptyState
        message="Brak wizyt do oceny. Po wizycie umówionej przez Detaileed pojawi się tutaj."
        icon={MessageSquareHeart}
      />
    );
  }
  return (
    <ul className="space-y-3">
      {data.map((visit) => (
        <li key={visit.bookingId} className="rounded-lg border border-border bg-surface p-4 sm:p-5">
          <ReviewForm visit={visit} />
        </li>
      ))}
    </ul>
  );
}
