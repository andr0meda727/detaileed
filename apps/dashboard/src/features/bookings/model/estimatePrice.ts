import type { VehicleSize } from '@detaileed/api-client';
import { priceFor } from '@detaileed/domain/listing';
import type { Service } from '@/features/services';

export interface PriceEstimate {
  /** Sum of the picked services' prices for the car size, in złoty. */
  total: number;
  /** How many picked services have no price for this size ("price on request"). */
  unpriced: number;
}

/** The price-list total for the picked services on a car of this size, like the customer site's estimate. */
export function estimatePrice(services: Service[], serviceIds: string[], size: VehicleSize): PriceEstimate {
  let total = 0;
  let unpriced = 0;
  for (const id of serviceIds) {
    const service = services.find((s) => s.id === id);
    const price = service ? priceFor(service, size) : null;
    if (price === null) unpriced += 1;
    else total += price;
  }
  return { total, unpriced };
}
