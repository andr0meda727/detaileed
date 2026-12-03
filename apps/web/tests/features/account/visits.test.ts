import { describe, expect, it } from 'vitest';
import { ApiError, type MyBookingDto } from '@detaileed/api-client';
import { isVisitNotFound } from '@/features/account/api/me';
import {
  VISIT_STATUS,
  toMyVisit,
  visitCarName,
  visitDay,
  visitDurationLabel,
  visitHours,
} from '@/features/account/model/visits';

const dto: MyBookingDto = {
  id: 'b1',
  studioId: 's1',
  studioName: 'Detail Kraków',
  timeZone: 'Europe/London',
  scheduledAt: '2026-11-20T09:00:00Z',
  endsAt: '2026-11-20T11:30:00Z',
  completedAt: null,
  status: 'Scheduled',
  totalPrice: '349.5',
  vehicle: { licensePlate: 'KR 12345', brand: 'Volvo', model: null, size: 'Large' },
  services: ['Mycie', 'Pranie tapicerki'],
};

describe('toMyVisit', () => {
  it('turns a decimal price into a number and keeps the rest', () => {
    expect(toMyVisit(dto)).toEqual({ ...dto, totalPrice: 349.5 });
    expect(toMyVisit({ ...dto, totalPrice: 120 }).totalPrice).toBe(120);
  });

  it('keeps an unpriced visit unpriced', () => {
    expect(toMyVisit({ ...dto, totalPrice: null }).totalPrice).toBeNull();
  });
});

describe('visit labels', () => {
  it('names every status with a tone', () => {
    expect(VISIT_STATUS.Scheduled).toEqual({ label: 'Zaplanowana', tone: 'info' });
    expect(VISIT_STATUS.Completed).toEqual({ label: 'Zakończona', tone: 'success' });
    expect(VISIT_STATUS.Cancelled).toEqual({ label: 'Anulowana', tone: 'danger' });
  });

  it('says how long a visit takes in hours and minutes', () => {
    expect(visitDurationLabel('2026-11-20T09:00:00Z', '2026-11-20T11:30:00Z')).toBe('2 godz. 30 min');
    expect(visitDurationLabel('2026-11-20T09:00:00Z', '2026-11-20T09:45:00Z')).toBe('45 min');
    expect(visitDurationLabel('2026-11-20T09:00:00Z', '2026-11-20T12:00:00Z')).toBe('3 godz.');
  });

  it('shows the day and hours in the studio time zone', () => {
    // dto is in London (UTC+0 in November); the same moment in Warsaw would be 10:00.
    expect(visitDay(dto)).toBe('pt., 20 listopada 2026');
    expect(visitHours(dto)).toBe('09:00–11:30');
    expect(visitHours({ ...dto, timeZone: 'Europe/Warsaw' })).toBe('10:00–12:30');
  });

  it('names the car by its brand and model when known', () => {
    expect(visitCarName({ licensePlate: 'X', brand: 'Volvo', model: 'XC60', size: 'Large' })).toBe('Volvo XC60');
    expect(visitCarName({ licensePlate: 'X', brand: null, model: null, size: 'Large' })).toBe('');
  });
});

describe('isVisitNotFound', () => {
  it('tells a missing visit from other failures', () => {
    expect(isVisitNotFound(new ApiError(404, { code: 'BOOKING_NOT_FOUND' }))).toBe(true);
    expect(isVisitNotFound(new ApiError(500))).toBe(false);
    expect(isVisitNotFound(new Error('offline'))).toBe(false);
  });
});
