import { describe, expect, it } from 'vitest';
import type { Service } from '@/features/services';
import { estimatePrice } from '@/features/bookings/model/estimatePrice';

const services: Service[] = [
  {
    id: 'wash',
    name: 'Mycie',
    category: 'ExteriorWash',
    durationMinutes: 60,
    prices: [
      { vehicleSize: 'Medium', price: 100 },
      { vehicleSize: 'Large', price: 150.5 },
    ],
  },
  {
    id: 'wax',
    name: 'Wosk',
    category: 'ExteriorWash',
    durationMinutes: 30,
    prices: [{ vehicleSize: 'Medium', price: 80 }],
  },
];

describe('estimatePrice', () => {
  it('sums the picked services’ prices for the car size', () => {
    expect(estimatePrice(services, ['wash', 'wax'], 'Medium')).toEqual({ total: 180, unpriced: 0 });
  });

  it('counts services without a price for the size', () => {
    expect(estimatePrice(services, ['wash', 'wax'], 'Large')).toEqual({ total: 150.5, unpriced: 1 });
  });

  it('is zero with nothing picked', () => {
    expect(estimatePrice(services, [], 'Medium')).toEqual({ total: 0, unpriced: 0 });
  });
});
