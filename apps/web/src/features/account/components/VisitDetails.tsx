'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { CalendarX, ChevronLeft } from 'lucide-react';
import { Alert, Badge, Button, EmptyState, LicensePlate, Skeleton } from '@detaileed/ui';
import { formatPln } from '@detaileed/domain/money';
import { formatInZone } from '@detaileed/domain/studioTime';
import { vehicleSizeLabel } from '@detaileed/domain/vehicleSize';
import { isVisitNotFound, useMyVisit } from '@/features/account/api/me';
import { VisitReviewPrompt } from '@/features/account/components/VisitReviewPrompt';
import {
  VISIT_STATUS,
  visitCarName,
  visitDay,
  visitDurationLabel,
  visitHours,
  type MyVisit,
} from '@/features/account/model/visits';

const BackLink = () => (
  <Link
    href="/account/visits"
    className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
  >
    <ChevronLeft size={16} strokeWidth={1.75} aria-hidden />
    Wszystkie wizyty
  </Link>
);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/** When a finished visit was completed or cancelled, in the studio's zone. */
const finishedAt = (visit: MyVisit) =>
  visit.completedAt &&
  formatInZone(visit.completedAt, visit.timeZone, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

function VisitSummary({ visit }: { visit: MyVisit }) {
  const status = VISIT_STATUS[visit.status];
  const car = visitCarName(visit.vehicle);
  const finished = visit.status !== 'Scheduled' ? finishedAt(visit) : null;
  return (
    <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <Link
          href={`/studio/${visit.studioId}`}
          className="text-lg font-semibold underline-offset-4 transition-colors duration-150 hover:underline"
        >
          {visit.studioName ?? 'Studio'}
        </Link>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <dl className="divide-y divide-border">
        <Row label="Data">{visitDay(visit)}</Row>
        <Row label="Godziny">
          <span className="font-mono tabular-nums">{visitHours(visit)}</span>
        </Row>
        <Row label="Czas trwania">{visitDurationLabel(visit.scheduledAt, visit.endsAt)}</Row>
        <Row label="Auto">
          <span className="flex flex-wrap items-center gap-2">
            {car && <span>{car}</span>}
            <LicensePlate plate={visit.vehicle.licensePlate} />
            <span className="text-muted-foreground">{vehicleSizeLabel(visit.vehicle.size)}</span>
          </span>
        </Row>
        <Row label={visit.status === 'Completed' ? 'Wykonane usługi' : 'Usługi'}>
          {visit.services.length > 0 ? (
            <ul className="space-y-1">
              {visit.services.map((name, i) => (
                <li key={`${i}:${name}`}>{name}</li>
              ))}
            </ul>
          ) : (
            '—'
          )}
        </Row>
        <Row label={visit.status === 'Completed' ? 'Cena końcowa' : 'Cena'}>
          <span className="font-mono font-medium tabular-nums">
            {visit.totalPrice === null ? '—' : `${formatPln(visit.totalPrice)} zł`}
          </span>
        </Row>
        {finished && (
          <Row label={status.label}>
            <span className="tabular-nums">{finished}</span>
          </Row>
        )}
      </dl>
    </section>
  );
}

/** One of the customer's visits: when, where, the car, the services and the price, plus a review prompt. */
export function VisitDetails({ id }: { id: string }) {
  const { data: visit, isLoading, error, refetch } = useMyVisit(id);

  let content: ReactNode;
  if (isLoading) {
    content = <Skeleton width="100%" height="320px" className="rounded-lg" />;
  } else if (visit) {
    content = (
      <>
        <VisitSummary visit={visit} />
        {visit.status === 'Completed' && <VisitReviewPrompt visitId={visit.id} />}
      </>
    );
  } else if (isVisitNotFound(error)) {
    content = (
      <EmptyState
        title="Nie znaleziono wizyty"
        message="Ta wizyta nie istnieje albo należy do innego konta."
        icon={CalendarX}
      />
    );
  } else {
    content = (
      <Alert
        tone="danger"
        title="Nie udało się wczytać wizyty"
        action={
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Spróbuj ponownie
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <BackLink />
      {content}
    </div>
  );
}
