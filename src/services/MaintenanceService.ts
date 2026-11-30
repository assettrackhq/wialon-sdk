// ABOUTME: Wialon native service-interval (maintenance reminder) reads and writes for units.
// ABOUTME: Thin wrappers over core/search_items (MAINTENANCE flag) and unit/update_service_interval.

import { WialonService } from "../core/WialonService";
import {
  WIALON_UNIT_DATA_FLAGS,
  type WialonBatchCall,
  type WialonBatchError,
  type WialonBatchResponse,
  type WialonSearchItemsResponse,
} from "../types/common";
import type {
  RegistryMaintenanceEventParams,
  UpdateServiceIntervalParams,
  UpdateServiceIntervalResponse,
  WialonEventMessage,
} from "../types/maintenance";
import type { WialonUnit } from "../types/units";
import { buildBatchParams } from "../utils/batch";

/** Wialon returns at most this many messages per `messages/load_interval` call. */
const DEFAULT_EVENT_LOAD_COUNT = 512;

const UNIT_SEARCH_SPEC = {
  itemsType: "avl_unit",
  propName: "sys_name",
  propValueMask: "*",
  sortType: "sys_name",
} as const;

/**
 * Reads and writes Wialon native service intervals ("maintenance reminders") on units.
 * Pure transport wrappers — status computation, baselines and bulk orchestration live in the
 * web app's maintenance service, not here.
 */
export class MaintenanceService extends WialonService {
  /**
   * Reads every unit together with its service intervals (`si`), interval cap (`simax`), the
   * odometer/engine-hours counters (`cnm`/`cneh`) needed to compute due status, and custom
   * properties (`prp`, which carry the long-term service log) — one core/search_items call with
   * BASE | MAINTENANCE | COUNTERS | CUSTOM_PROPERTIES.
   */
  async readIntervals(): Promise<WialonUnit[]> {
    const response = await this.call<WialonSearchItemsResponse<WialonUnit>>(
      "core/search_items",
      {
        spec: { ...UNIT_SEARCH_SPEC },
        force: 1,
        flags:
          WIALON_UNIT_DATA_FLAGS.BASE |
          WIALON_UNIT_DATA_FLAGS.MAINTENANCE |
          WIALON_UNIT_DATA_FLAGS.COUNTERS |
          WIALON_UNIT_DATA_FLAGS.CUSTOM_PROPERTIES,
        from: 0,
        to: 0,
      }
    );
    return response.items ?? [];
  }

  /** Create, update or delete a single service interval on a unit. */
  updateInterval(
    params: UpdateServiceIntervalParams
  ): Promise<UpdateServiceIntervalResponse> {
    return this.call("unit/update_service_interval", params);
  }

  /**
   * Registers a completed maintenance event on a unit (native registrar / registry).
   * Baseline advancement of a linked interval is done separately via updateInterval so the
   * done-count is deterministic; pass no `done_svcs` to avoid a native double-reset.
   */
  registerEvent(params: RegistryMaintenanceEventParams): Promise<unknown> {
    return this.call("unit/registry_maintenance_event", params);
  }

  /**
   * Applies many interval writes in a single core/batch — e.g. bulk-create the same reminder
   * across selected units. Returns one result per write (or `{ error }` for that write).
   */
  batchUpdateIntervals(
    updates: UpdateServiceIntervalParams[]
  ): Promise<WialonBatchResponse<UpdateServiceIntervalResponse | WialonBatchError>> {
    const calls: WialonBatchCall<UpdateServiceIntervalParams>[] = updates.map(
      (params) => ({ svc: "unit/update_service_interval", params })
    );
    return this.call("core/batch", buildBatchParams(calls));
  }

  /**
   * Loads a unit's event messages (`tp:"evt"`) over a time window via `messages/load_interval`.
   * The returned messages are indexed by position for a following `deleteLoadedMessage` — the two
   * together remove a registered maintenance event from a unit's message memory.
   *
   * Wialon truncates to `loadCount` without saying so, so a window busier than the cap comes back
   * short and silent. Raise it for a long window; the default matches what the apps needed.
   */
  async loadEvents(
    itemId: number,
    timeFrom: number,
    timeTo: number,
    loadCount = DEFAULT_EVENT_LOAD_COUNT
  ): Promise<WialonEventMessage[]> {
    const res = await this.call<{ messages?: WialonEventMessage[] }>("messages/load_interval", {
      itemId,
      timeFrom,
      timeTo,
      flags: 0x600,
      flagsMask: 0xff00,
      loadCount,
    });
    return res.messages ?? [];
  }

  /** Deletes a message by its index within the currently loaded interval (`messages/delete_message`). */
  deleteLoadedMessage(msgIndex: number): Promise<unknown> {
    return this.call("messages/delete_message", { msgIndex: String(msgIndex) });
  }
}
