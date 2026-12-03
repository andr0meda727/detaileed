'use client';

import { useState } from 'react';
import { MessageSquareHeart } from 'lucide-react';
import { Button } from '@detaileed/ui';
import { usePendingReviews } from '@/features/account/api/me';
import { ReviewForm } from '@/features/account/components/ReviewForm';

/**
 * "Wystaw opinię" for a visit the customer can still review; nothing otherwise. Sending the review refreshes the
 * visits to review, so the prompt goes away.
 */
export function VisitReviewPrompt({ visitId }: { visitId: string }) {
  const { data } = usePendingReviews();
  const [open, setOpen] = useState(false);
  const reviewable = data?.find((v) => v.bookingId === visitId);
  if (!reviewable) return null;

  return (
    <section aria-label="Opinia o wizycie" className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      {open ? (
        <ReviewForm visit={reviewable} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Jak poszło? Twoja opinia pomoże innym wybrać studio.</p>
          <Button icon={MessageSquareHeart} onClick={() => setOpen(true)}>
            Wystaw opinię
          </Button>
        </div>
      )}
    </section>
  );
}
