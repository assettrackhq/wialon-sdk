import { describe, expect, it } from "vitest";
import type { WialonTripStatusUpdatePayload } from "../src";
import { buildBatchParams, extractTripsFromEventsResponse, isBatchError } from "../src";
import { normalizeDriverBindings } from "../src/utils/driverBindings";
import { buildStatusUpdatePayload, buildNoteUpdatePayload, buildStatusBatchCalls, buildNoteBatchCalls } from "../src/utils/tripUpdates";

describe("driverBindings utils", () => {
  describe("normalizeDriverBindings()", () => {
    it("returns empty array for empty response", () => {
      const result = normalizeDriverBindings({});
      expect(result).toEqual([]);
    });

    it("normalizes simple binding intervals", () => {
      const response = {
        "7": [
          { t: 1000, u: 101 },
          { t: 2000, u: 0 },
        ],
      };

      const result = normalizeDriverBindings(response);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        d: 7,
        u: 101,
        bt: 1000,
        ut: 2000,
      });
    });

    it("skips events with u <= 0", () => {
      const response = {
        "7": [
          { t: 1000, u: 0 },
        ],
      };

      const result = normalizeDriverBindings(response);

      expect(result).toEqual([]);
    });

    it("handles multiple bindings for same driver", () => {
      const response = {
        "7": [
          { t: 1000, u: 101 },
          { t: 2000, u: 0 },
          { t: 3000, u: 102 },
          { t: 4000, u: 0 },
        ],
      };

      const result = normalizeDriverBindings(response);

      expect(result).toHaveLength(2);
      const first = result[0];
      const second = result[1];
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      if (!first || !second) {
        throw new Error("Expected two normalized bindings");
      }

      expect(first.u).toBe(101);
      expect(first.bt).toBe(1000);
      expect(first.ut).toBe(2000);
      expect(second.u).toBe(102);
      expect(second.bt).toBe(3000);
      expect(second.ut).toBe(4000);
    });

    it("sets ut to 0 when no end event follows", () => {
      const response = {
        "7": [
          { t: 1000, u: 101 },
        ],
      };

      const result = normalizeDriverBindings(response);

      expect(result).toHaveLength(1);
      const first = result[0];
      expect(first).toBeDefined();
      if (!first) {
        throw new Error("Expected one normalized binding");
      }

      expect(first.ut).toBe(0);
    });

    it("throws on non-array values", () => {
      const response = {
        "7": "not an array",
      };

      expect(() => normalizeDriverBindings(response)).toThrow(
        'Wialon returned invalid binding events for driver "7".'
      );
    });

    it("throws on malformed binding events", () => {
      const response = {
        "7": [{ t: 1000, u: 101 }, { invalid: true }],
      };

      expect(() => normalizeDriverBindings(response)).toThrow(
        'Wialon returned an invalid binding end event for driver "7".'
      );
    });

    it("handles multiple drivers", () => {
      const response = {
        "7": [{ t: 1000, u: 101 }, { t: 2000, u: 0 }],
        "8": [{ t: 1500, u: 102 }, { t: 2500, u: 0 }],
      };

      const result = normalizeDriverBindings(response);

      expect(result).toHaveLength(2);
      const first = result[0];
      const second = result[1];
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      if (!first || !second) {
        throw new Error("Expected two normalized bindings");
      }

      expect(first.d).toBe(7);
      expect(second.d).toBe(8);
    });
  });
});

describe("tripUpdates utils", () => {
  describe("buildStatusUpdatePayload()", () => {
    it("builds correct payload for Business status", () => {
      const result = buildStatusUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Business",
      });

      expect(result.itemId).toBe(101);
      expect(result.eventType).toBe("trips");
      expect(result.ivalType).toBe(1);
      expect(result.ivalFrom).toBe(1000);
      expect(result.ivalTo).toBe(2000);
      expect(result.params.ui_text).toBe("Business");
    });

    it("builds correct payload for Personal status", () => {
      const result = buildStatusUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Personal",
      });

      expect(result.params.ui_text).toBe("Personal");
    });

    it("includes userName when provided", () => {
      const result = buildStatusUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Business",
        userName: "Alice",
      });

      expect(result.params.un).toBe("Alice");
    });

    it("includes changedAt timestamp", () => {
      const result = buildStatusUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Business",
        changedAt: 1700000000,
      });

      expect(result.params.tc).toBe(1700000000);
    });

    it("preserves existing params", () => {
      const result = buildStatusUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        status: "Business",
        existingParams: { nt: "Note", un: "Original" },
      });

      expect(result.params.nt).toBe("Note");
      expect(result.params.un).toBe("Original");
    });
  });

  describe("buildNoteUpdatePayload()", () => {
    it("builds correct payload with note", () => {
      const result = buildNoteUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        note: "Customer pickup",
      });

      expect(result.itemId).toBe(101);
      expect(result.params.nt).toBe("Customer pickup");
    });

    it("includes userName and changedAt", () => {
      const result = buildNoteUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        note: "Note",
        userName: "Bob",
        changedAt: 1700000000,
      });

      expect(result.params.un).toBe("Bob");
      expect(result.params.tc).toBe(1700000000);
    });

    it("preserves existing params", () => {
      const result = buildNoteUpdatePayload({
        unitId: 101,
        timeFrom: 1000,
        timeTo: 2000,
        note: "New note",
        existingParams: { ui_text: "Business" },
      });

      expect(result.params.ui_text).toBe("Business");
    });
  });

  describe("buildStatusBatchCalls()", () => {
    it("builds batch calls for multiple status updates", () => {
      const payloads: WialonTripStatusUpdatePayload[] = [
        { unitId: 101, timeFrom: 1000, timeTo: 2000, status: "Business" },
        { unitId: 102, timeFrom: 2000, timeTo: 3000, status: "Personal" },
      ];

      const result = buildStatusBatchCalls(payloads);

      expect(result).toHaveLength(2);
      const first = result[0];
      const second = result[1];
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      if (!first || !second) {
        throw new Error("Expected two batch calls");
      }

      expect(first.svc).toBe("unit/update_event_data");
      expect(first.params.params.ui_text).toBe("Business");
      expect(second.params.params.ui_text).toBe("Personal");
    });

    it("returns empty array for empty input", () => {
      const result = buildStatusBatchCalls([]);
      expect(result).toEqual([]);
    });
  });

  describe("buildNoteBatchCalls()", () => {
    it("builds batch calls for multiple note updates", () => {
      const payloads = [
        { unitId: 101, timeFrom: 1000, timeTo: 2000, note: "Note 1" },
        { unitId: 102, timeFrom: 2000, timeTo: 3000, note: "Note 2" },
      ];

      const result = buildNoteBatchCalls(payloads);

      expect(result).toHaveLength(2);
      const first = result[0];
      const second = result[1];
      expect(first).toBeDefined();
      expect(second).toBeDefined();
      if (!first || !second) {
        throw new Error("Expected two batch calls");
      }

      expect(first.svc).toBe("unit/update_event_data");
      expect(first.params.params.nt).toBe("Note 1");
      expect(second.params.params.nt).toBe("Note 2");
    });

    it("returns empty array for empty input", () => {
      const result = buildNoteBatchCalls([]);
      expect(result).toEqual([]);
    });
  });
});

describe("batch utils", () => {
  describe("buildBatchParams()", () => {
    it("wraps the call list in the envelope core/batch expects", () => {
      const calls = [{ svc: "events/load", params: { itemId: 101 } }];

      expect(buildBatchParams(calls)).toEqual({ params: calls, flags: 0 });
    });

    it("passes a custom flags value through", () => {
      expect(buildBatchParams([], 1).flags).toBe(1);
    });
  });

  describe("isBatchError()", () => {
    it("narrows the failure entries Wialon returns inline", () => {
      expect(isBatchError({ error: 1003 })).toBe(true);
      expect(isBatchError({ error: 7 })).toBe(true);
    });

    it("leaves success payloads alone", () => {
      // Zero is Wialon saying "no error", and the transport reads it the same way. A search
      // response carrying `error: 0` is a result, not a failure.
      expect(isBatchError({ error: 0 })).toBe(false);
      expect(isBatchError({ items: [], totalItemsCount: 0, error: 0 })).toBe(false);
      expect(isBatchError({ events: {} })).toBe(false);
      expect(isBatchError([])).toBe(false);
      expect(isBatchError(null)).toBe(false);
      expect(isBatchError(undefined)).toBe(false);
      expect(isBatchError({ error: "1003" })).toBe(false);
    });
  });
});

describe("tripResponseParser", () => {
  const trip = {
    from: { t: 1700000000, x: 18.2, y: 59.2 },
    to: { t: 1700003600, x: 18.3, y: 59.3 },
  };

  describe("extractTripsFromEventsResponse()", () => {
    it("reads the array selector format", () => {
      const response = { selector: [{ d: { trips: { "0": [trip] } } }] };

      expect(extractTripsFromEventsResponse(response)).toEqual([trip]);
    });

    it("reads the object selector format", () => {
      const response = { selector: { trips: { "0": [trip] } } };

      expect(extractTripsFromEventsResponse(response)).toEqual([trip]);
    });

    it("returns empty for a response carrying no trips", () => {
      expect(extractTripsFromEventsResponse({ selector: [{ d: {} }] })).toEqual([]);
      expect(extractTripsFromEventsResponse({ selector: [] })).toEqual([]);
      expect(extractTripsFromEventsResponse({ events: {} })).toEqual([]);
    });

    it("returns empty for a non-object response", () => {
      expect(extractTripsFromEventsResponse(null)).toEqual([]);
      expect(extractTripsFromEventsResponse(undefined)).toEqual([]);
      expect(extractTripsFromEventsResponse("nope")).toEqual([]);
    });
  });
});
