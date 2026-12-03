import type { MyBookingDto, MyBookingStatus, VehicleSize } from '@detaileed/api-client';
import { formatInZone, timeInZone } from '@detaileed/domain/studioTime';

/** One of the caller's visits, with the price as a number. Times are UTC; show them in `timeZone`, the studio's. */
export interface MyVisit {
  id: string;
  studioId: string;
  studioName: string | null;
  timeZone: string;
  scheduledAt: string;
  endsAt: string;
  /** When the visit was completed or cancelled; null while it is scheduled. */
  completedAt: string | null;
  status: MyBookingStatus;
  totalPrice: number | null;
  vehicle: { licensePlate: string; brand: string | null; model: string | null; size: VehicleSize };
  /** Names of the services done (or planned) on the visit. */
  services: string[];
}

export function toMyVisit(dto: MyBookingDto): MyVisit {
  return {
    id: dto.id,
    studioId: dto.studioId,
    studioName: dto.studioName,
    timeZone: dto.timeZone,
    scheduledAt: dto.scheduledAt,
    endsAt: dto.endsAt,
    completedAt: dto.completedAt,
    status: dto.status,
    totalPrice: dto.totalPrice == null ? null : Number(dto.totalPrice),
    vehicle: dto.vehicle,
    services: dto.services,
  };
}

/** Customer-facing status labels and badge tones (the booking tones of docs/design-system.md). */
export const VISIT_STATUS: Record<MyBookingStatus, { label: string; tone: 'info' | 'success' | 'danger' }> = {
  Scheduled: { label: 'Zaplanowana', tone: 'info' },
  Completed: { label: 'Zakończona', tone: 'success' },
  Cancelled: { label: 'Anulowana', tone: 'danger' },
};

/** How long a visit takes, e.g. "2 godz. 30 min", "45 min", "3 godz.". */
export function visitDurationLabel(scheduledAt: string, endsAt: string): string {
  const minutes = Math.max(0, Math.round((new Date(endsAt).getTime() - new Date(scheduledAt).getTime()) / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} godz.` : `${hours} godz. ${rest} min`;
}

/** The car as the customer knows it: "Toyota Corolla", or an empty string when neither is known. */
export const visitCarName = (vehicle: MyVisit['vehicle']) => [vehicle.brand, vehicle.model].filter(Boolean).join(' ');

/** The visit's day in the studio's time zone, e.g. "pt., 20 listopada 2026". */
export const visitDay = (visit: Pick<MyVisit, 'scheduledAt' | 'timeZone'>) =>
  formatInZone(visit.scheduledAt, visit.timeZone, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });

/** Start and end in the studio's time zone, e.g. "09:00–11:30". */
export const visitHours = (visit: Pick<MyVisit, 'scheduledAt' | 'endsAt' | 'timeZone'>) =>
  `${timeInZone(visit.scheduledAt, visit.timeZone)}–${timeInZone(visit.endsAt, visit.timeZone)}`;
