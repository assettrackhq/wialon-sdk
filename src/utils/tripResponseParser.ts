import type { WialonTripRecord } from "../types/trips";

/**
 * Extracts trip records from a Wialon `events/load` response.
 *
 * Wialon returns `selector` in two possible formats:
 *   - Array: `selector[0].d.trips["0"]` (standard response)
 *   - Object: `selector.trips["0"]` (legacy/alternative format)
 *
 * This function handles both transparently.
 */
export function extractTripsFromEventsResponse(response: unknown): WialonTripRecord[] {
  if (!response || typeof response !== "object") return [];
  const r = response as Record<string, unknown>;

  // Array format: selector[0].d.trips["0"]
  if (Array.isArray(r.selector) && r.selector.length > 0) {
    const first = r.selector[0] as Record<string, unknown> | undefined;
    const d = first?.d as Record<string, unknown> | undefined;
    const trips = d?.trips as Record<string, WialonTripRecord[]> | undefined;
    return trips?.["0"] ?? [];
  }

  // Object format fallback: selector.trips["0"]
  const selector = r.selector as Record<string, unknown> | undefined;
  const trips = selector?.trips as Record<string, WialonTripRecord[]> | undefined;
  return trips?.["0"] ?? [];
}
