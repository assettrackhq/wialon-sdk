import { WialonService } from "../core/WialonService";
import { WialonSdkError } from "../errors/WialonSdkError";
import type {
  WialonCleanupDriverIntervalPayload,
  WialonDriver,
  WialonDriverBinding,
  WialonDriverBindingsPayload,
  WialonDriverResource,
  WialonUnitDriverMap,
  WialonUnitDriversPayload,
  WialonBindUnitDriverPayload,
} from "../types/drivers";
import { WIALON_RESOURCE_DATA_FLAGS } from "../types/common";
import { normalizeDriverBindings } from "../utils/driverBindings";

const CAN_BIND_DRIVERS = 0x200;

/**
 * `WialonDriver.id` is the resource id with the driver id appended in six digits, so that one
 * number identifies a driver across the whole account. Six digits is the whole budget: a larger
 * driver id shifts the boundary and two different pairs can then encode to the same number
 * (resource 12 + driver 1234567 and resource 121 + driver 234567 both give 121234567), which
 * silently attributes one driver's trips to another.
 */
const MAX_ENCODABLE_DRIVER_ID = 999_999;

function compositeDriverId(resourceId: number, driverId: number): number {
  const composite = Number(`${resourceId}${String(driverId).padStart(6, "0")}`);
  if (driverId > MAX_ENCODABLE_DRIVER_ID || !Number.isSafeInteger(composite)) {
    throw new WialonSdkError(
      `Driver ${driverId} in resource ${resourceId} cannot be encoded as a unique id. ` +
        "Use `resourceId` together with `originalDriverId` instead.",
      { code: 3, service: "core/search_items" }
    );
  }
  return composite;
}
const DRIVER_SEARCH_FLAGS =
  WIALON_RESOURCE_DATA_FLAGS.BASE | WIALON_RESOURCE_DATA_FLAGS.DRIVERS;
const DRIVER_SEARCH_FLAGS_WITH_EXTRA_RESOURCE_DATA =
  DRIVER_SEARCH_FLAGS | WIALON_RESOURCE_DATA_FLAGS.BILLING_INFORMATION;

function normalizeCustomFields(fields?: Record<string, unknown>): Record<string, string> | undefined {
  if (!fields) return undefined;

  const normalized = Object.fromEntries(
    Object.entries(fields)
      .filter(([, value]) => value !== null && value !== undefined)
      .map(([name, value]) => [name, String(value)])
  );

  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

export class DriversService extends WialonService {
  /**
   * Lists drivers by flattening accessible Wialon resources.
   *
   * Payload: optional `includePermissions` switch controlling returned ACL info.
   * Returns: flat driver list with resource metadata and permission flag.
   *
   * @example
   * const drivers = await sdk.drivers.list();
   */
  async list(includePermissions = true): Promise<WialonDriver[]> {
    const response = await this.call<{ items?: WialonDriverResource[] }>("core/search_items", {
      spec: {
        itemsType: "avl_resource",
        propName: "sys_name",
        propValueMask: "*",
        sortType: "sys_name",
      },
      force: 1,
      // Kept for backward compatibility: the "includePermissions" branch historically requested
      // extra resource payload in addition to `uacl`, even though access rights are already
      // present in the base flag.
      flags: includePermissions
        ? DRIVER_SEARCH_FLAGS_WITH_EXTRA_RESOURCE_DATA
        : DRIVER_SEARCH_FLAGS,
      from: 0,
      to: 0,
    });

    const resources = response.items ?? [];
    return resources.flatMap((resource) =>
      Object.values(resource.drvrs ?? {}).map((driver) => ({
        id: compositeDriverId(resource.id, driver.id),
        resourceId: resource.id,
        resourceName: resource.nm,
        originalDriverId: driver.id,
        // A driver can be named numerically ("1234"), and Wialon then sends a JSON number.
        // Coerce so `WialonDriver.name` really is the string its type promises — consumers
        // call `.toLowerCase()` / `.split()` on it.
        name: String(driver.n ?? ""),
        hasManagePermission: includePermissions
          ? ((resource.uacl ?? 0) & CAN_BIND_DRIVERS) !== 0
          : true,
        ...(driver.c ? { code: String(driver.c) } : {}),
        ...(driver.p ? { phone: driver.p } : {}),
        ...(driver.e ? { email: driver.e } : {}),
        ...(typeof driver.ct === "number" ? { createdTime: driver.ct } : {}),
        ...(typeof driver.mt === "number" ? { modifiedTime: driver.mt } : {}),
        ...(typeof driver.bu === "number" ? { boundUnit: driver.bu } : {}),
        ...(typeof driver.pu === "number" ? { previousBoundUnit: driver.pu } : {}),
        ...(typeof driver.bt === "number" ? { boundTime: driver.bt } : {}),
        ...(driver.ds ? { description: driver.ds } : {}),
        ...(driver.jp ? { customFields: normalizeCustomFields(driver.jp) } : {}),
        ...(driver.ej ? { extendedJson: driver.ej } : {}),
        ...(driver.pos
          ? { position: { latitude: driver.pos.y, longitude: driver.pos.x } }
          : {}),
        ...(driver.infr ? { infringements: driver.infr } : {}),
      }))
    );
  }

  /**
   * Fetches unit-to-driver bindings via `resource/get_unit_drivers`.
   *
   * Payload: resource id plus optional unix range.
   * Returns: map where keys are unit ids and values are binding intervals.
   *
   * @example
   * const byUnit = await sdk.drivers.getUnitDrivers({ resourceId: 2001 });
   */
  getUnitDrivers(payload: WialonUnitDriversPayload): Promise<WialonUnitDriverMap> {
    return this.call("resource/get_unit_drivers", {
      itemId: payload.resourceId,
      unitId: 0,
      timeFrom: payload.timeFrom ?? 0,
      timeTo: payload.timeTo ?? 0,
    });
  }

  /**
   * Fetches driver bindings and normalizes them into start/end intervals.
   *
   * Payload: resource id plus optional unit, driver and unix range filters.
   * Returns: normalized binding list with `bt`/`ut` timestamps.
   *
   * @example
   * const bindings = await sdk.drivers.getDriverBindings({ resourceId: 2001, unitId: 101 });
   */
  async getDriverBindings(
    payload: WialonDriverBindingsPayload
  ): Promise<WialonDriverBinding[]> {
    const response = await this.call<Record<string, Array<{ t: number; u: number }>>>(
      "resource/get_driver_bindings",
      {
        resourceId: payload.resourceId,
        unitId: payload.unitId ?? 0,
        driverId: payload.driverId ?? 0,
        timeFrom: payload.timeFrom ?? 0,
        timeTo: payload.timeTo ?? 0,
      }
    );
    return normalizeDriverBindings(response);
  }

  /**
   * Binds a driver to a unit using `resource/bind_unit_driver`.
   *
   * Payload: resource id, unit id, driver id, unix `time` and optional mode.
   * Returns: raw Wialon response.
   *
   * @example
   * await sdk.drivers.bindUnitDriver({ resourceId: 2001, unitId: 101, driverId: 7, time: Date.now() / 1000 });
   */
  bindUnitDriver(payload: WialonBindUnitDriverPayload): Promise<unknown> {
    return this.call("resource/bind_unit_driver", {
      ...payload,
      mode: payload.mode ?? 1,
    });
  }

  /**
   * Unbinds a driver by calling the same `resource/bind_unit_driver` endpoint with `mode: 0`.
   *
   * Payload: resource id, unit id, driver id and unix `time`.
   * Returns: raw Wialon response.
   *
   * @example
   * await sdk.drivers.unbindUnitDriver({ resourceId: 2001, unitId: 101, driverId: 7, time });
   */
  unbindUnitDriver(payload: WialonBindUnitDriverPayload): Promise<unknown> {
    return this.call("resource/bind_unit_driver", { ...payload, mode: 0 });
  }

  /**
   * Removes a driver assignment interval using `resource/cleanup_driver_interval`.
   *
   * Payload: resource id, unit id, driver id, start/end timestamps and optional cleanup mode.
   * Returns: raw Wialon cleanup response.
   *
   * @example
   * await sdk.drivers.cleanupInterval({ resourceId: 2001, unitId: 101, driverId: 7, timeFrom, timeTo });
   */
  cleanupInterval(payload: WialonCleanupDriverIntervalPayload): Promise<unknown> {
    return this.call("resource/cleanup_driver_interval", {
      resourceId: payload.resourceId,
      driverId: payload.driverId,
      timeFrom: payload.timeFrom,
      timeTo: payload.timeTo,
      unitId: payload.unitId,
      ...(typeof payload.mode === "number" ? { mode: payload.mode } : {}),
    });
  }
}
