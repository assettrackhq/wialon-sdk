import { WialonSdkError } from "../errors/WialonSdkError";
import type { WialonDriverBinding } from "../types/drivers";

interface DriverBindingEvent {
  t: number;
  u: number;
}

function invalidDriverBindingsResponse(message: string): never {
  throw new WialonSdkError(message, {
    code: 3,
    service: "resource/get_driver_bindings",
  });
}

function isDriverBindingEvent(value: unknown): value is DriverBindingEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as DriverBindingEvent).t === "number" &&
    typeof (value as DriverBindingEvent).u === "number"
  );
}

export function normalizeDriverBindings(
  response: Record<string, unknown>
): WialonDriverBinding[] {
  if (
    typeof response !== "object" ||
    response === null ||
    Array.isArray(response)
  ) {
    invalidDriverBindingsResponse(
      "Wialon returned an invalid driver bindings payload."
    );
  }

  const bindings: WialonDriverBinding[] = [];

  for (const [driverId, events] of Object.entries(response)) {
    if (!Array.isArray(events)) {
      invalidDriverBindingsResponse(
        `Wialon returned invalid binding events for driver "${driverId}".`
      );
    }

    const parsedDriverId = Number(driverId);
    if (!Number.isFinite(parsedDriverId)) {
      invalidDriverBindingsResponse(
        `Wialon returned an invalid driver id "${driverId}" in bindings payload.`
      );
    }

    // `Array.isArray` on an `unknown` widens to `any[]`, which hands every element out as `any`
    // and switches the type checks below off. The payload is untrusted, so keep it `unknown`.
    const entries = events as unknown[];

    for (let index = 0; index < entries.length; index += 1) {
      const event = entries[index];
      if (!isDriverBindingEvent(event)) {
        invalidDriverBindingsResponse(
          `Wialon returned an invalid binding event for driver "${driverId}".`
        );
      }
      if (event.u <= 0) continue;

      const nextEvent = entries[index + 1];
      if (nextEvent !== undefined && !isDriverBindingEvent(nextEvent)) {
        invalidDriverBindingsResponse(
          `Wialon returned an invalid binding end event for driver "${driverId}".`
        );
      }
      bindings.push({
        d: parsedDriverId,
        u: event.u,
        bt: event.t,
        ut: isDriverBindingEvent(nextEvent) && nextEvent.u === 0 ? nextEvent.t : 0,
      });

      if (isDriverBindingEvent(nextEvent) && nextEvent.u === 0) index += 1;
    }
  }

  return bindings;
}
