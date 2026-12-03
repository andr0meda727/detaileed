'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import { ApiError, type ReviewableVisitDto } from '@detaileed/api-client';
import { Alert, Button, StarRating, Textarea, useToast } from '@detaileed/ui';
import { getApiErrorMessage } from '@detaileed/domain/apiErrors';
import { DEFAULT_TIME_ZONE, formatInZone } from '@detaileed/domain/studioTime';
import { useSubmitReview } from '@/features/account/api/me';

const MAX_COMMENT = 2000;

const REVIEW_ERRORS: Record<string, string> = {
  REVIEW_ALREADY_EXISTS: 'Ta wizyta ma już Twoją opinię.',
  REVIEW_PERIOD_OVER: 'Minęło 90 dni od wizyty, więc nie można już jej ocenić.',
  REVIEWABLE_VISIT_NOT_FOUND: 'Nie znaleziono tej wizyty.',
  CUSTOMER_PROFILE_REQUIRED: 'Uzupełnij dane kontaktowe, aby wystawić opinię (podpiszemy ją Twoim imieniem).',
};

const day = (iso: string) => formatInZone(iso, DEFAULT_TIME_ZONE, { day: 'numeric', month: 'long', year: 'numeric' });

/** Stars and a comment for one completed visit; sending it removes the visit from the ones to review. */
export function ReviewForm({ visit }: { visit: ReviewableVisitDto }) {
  const { addToast } = useToast();
  const submit = useSubmitReview();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const send = () => {
    if (rating === 0) {
      setError('Wybierz ocenę od 1 do 5 gwiazdek.');
      return;
    }
    setError(null);
    submit.mutate(
      { bookingId: visit.bookingId, rating, comment: comment.trim() || null },
      {
        onSuccess: () => addToast('Dziękujemy za opinię!', 'success'),
        onError: (err) =>
          setError(
            err instanceof ApiError && err.code && REVIEW_ERRORS[err.code]
              ? REVIEW_ERRORS[err.code]
              : getApiErrorMessage(err, 'Nie udało się wysłać opinii.'),
          ),
      },
    );
  };

  return (
    <div className="space-y-3">
      <div className="space-y-0.5">
        <p className="font-medium">{visit.studioName ?? 'Studio'}</p>
        <p className="text-xs text-faint">
          Wizyta {day(visit.completedAt)} · opinię możesz wystawić do {day(visit.reviewableUntil)}
        </p>
      </div>
      <StarRating
        value={rating}
        onChange={setRating}
        size={26}
        label={`Ocena wizyty w ${visit.studioName ?? 'studiu'}`}
      />
      <Textarea
        label="Komentarz (opcjonalnie)"
        rows={3}
        maxLength={MAX_COMMENT}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Jak było? Co studio zrobiło dobrze, co można poprawić?"
      />
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex justify-end">
        <Button icon={Send} loading={submit.isPending} onClick={send}>
          Wyślij opinię
        </Button>
      </div>
    </div>
  );
}
