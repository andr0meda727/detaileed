'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarClock, CalendarRange, ChevronRight } from 'lucide-react';
import { Alert, Badge, Button, EmptyState, LicensePlate, Pagination, Skeleton } from '@detaileed/ui';
import { formatPln } from '@detaileed/domain/money';
import { vehicleSizeLabel } from '@detaileed/domain/vehicleSize';
import { useMyVisits } from '@/features/account/api/me';
import { VISIT_STATUS, visitCarName, visitDay, visitHours, type MyVisit } from '@/features/account/model/visits';

function VisitItem({ visit }: { visit: MyVisit }) {
  const status = VISIT_STATUS[visit.status];
  const car = visitCarName(visit.vehicle);
  return (
    <li className="space-y-3 rounded-lg border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/studio/${visit.studioId}`}
          className="font-medium underline-offset-4 transition-colors duration-150 hover:underline"
        >
          {visit.studioName ?? 'Studio'}
        </Link>
        <Badge tone={status.tone} size="sm">
          {status.label}
        </Badge>
      </div>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
        <CalendarClock size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted-foreground" />
        <span>{visitDay(visit)}</span>
        <span className="font-mono tabular-nums">{visitHours(visit)}</span>
      </p>
      <div className="space-y-1.5 text-sm text-muted-foreground">
        {visit.services.length > 0 && <p className="text-foreground">{visit.services.join(', ')}</p>}
        <p className="flex flex-wrap items-center gap-2">
          {car && <span>{car}</span>}
          <LicensePlate plate={visit.vehicle.licensePlate} />
          <span>{vehicleSizeLabel(visit.vehicle.size)}</span>
        </p>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-sm">
          <span className="text-muted-foreground">Cena: </span>
          <span className="font-mono font-medium tabular-nums">
            {visit.totalPrice === null ? '—' : `${formatPln(visit.totalPrice)} zł`}
          </span>
        </p>
        <Button asChild variant="secondary" size="sm">
          <Link href={`/account/visits/${visit.id}`} aria-label={`Szczegóły wizyty z ${visitDay(visit)}`}>
            Szczegóły
            <ChevronRight size={16} strokeWidth={1.75} aria-hidden />
          </Link>
        </Button>
      </div>
    </li>
  );
}

/** The customer's visits at every studio, newest first; times in each studio's own time zone. */
export function MyVisitsView() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useMyVisits(page);

  if (isLoading) return <Skeleton width="100%" height="240px" className="rounded-lg" />;
  if (isError && !data) {
    return (
      <Alert
        tone="danger"
        title="Nie udało się wczytać wizyt"
        action={
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Spróbuj ponownie
          </Button>
        }
      />
    );
  }
  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <EmptyState
          message="Nie masz jeszcze wizyt. Pojawią się tutaj, gdy studio przyjmie Twoje zapytanie."
          icon={CalendarRange}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((v) => (
            <VisitItem key={v.id} visit={v} />
          ))}
        </ul>
      )}
      {data && <Pagination page={page} totalPages={data.totalPages} onPageChange={setPage} />}
    </div>
  );
}
