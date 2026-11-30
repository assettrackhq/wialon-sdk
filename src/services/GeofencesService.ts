import { WialonService } from "../core/WialonService";
import type {
  WialonGeocodePoint,
  WialonGeocodeResult,
  WialonResourceWithZones,
} from "../types/geofences";
import { WIALON_RESOURCE_GEOFENCE_FLAGS } from "../types/geofences";

export class GeofencesService extends WialonService {
  /**
   * Loads resources together with zone and zone-group data.
   *
   * Payload: optional custom flags override.
   * Returns: raw resources with `zl`/`zg` zone maps.
   *
   * @example
   * const resources = await sdk.geofences.listResourcesWithZones();
   */
  async listResourcesWithZones(flags = WIALON_RESOURCE_GEOFENCE_FLAGS) {
    const response = await this.call<{ items?: WialonResourceWithZones[] }>("core/search_items", {
      spec: {
        itemsType: "avl_resource",
        propName: "sys_name",
        propValueMask: "*",
        sortType: "sys_name",
      },
      force: 1,
      flags,
      from: 0,
      to: 0,
    });
    return response.items ?? [];
  }

  /**
   * Loads one resource with its zone payload using `core/search_item`.
   *
   * Payload: resource id and optional flags.
   * Returns: the resource or `undefined`.
   *
   * @example
   * const resource = await sdk.geofences.getResource(5001);
   */
  async getResource(
    resourceId: number,
    flags = WIALON_RESOURCE_GEOFENCE_FLAGS
  ): Promise<WialonResourceWithZones | undefined> {
    const response = await this.call<{ item?: WialonResourceWithZones }>("core/search_item", {
      id: resourceId,
      flags,
    });
    return response.item;
  }

  /**
   * Reverse-geocodes coordinates through Wialon's `gis_geocode` endpoint.
   *
   * Payload: array of `{ lat, lng }` points and optional `flags`.
   * Returns: geocoding result array matching the input order; empty when Wialon has no data.
   *
   * @example
   * const addresses = await sdk.geofences.geocode([{ lat: 53.9, lng: 27.56 }]);
   */
  geocode(
    points: WialonGeocodePoint[],
    flags = "1255211008",
    signal?: AbortSignal
  ): Promise<WialonGeocodeResult[]> {
    const gisSid = this.runtime.getGisSessionId();
    const uid = this.runtime.getUserId?.();
    return this.transport.geocode(
      points,
      {
        sid: this.requireSessionId(),
        ...(gisSid ? { gisSid } : {}),
        ...(uid ? { uid } : {}),
      },
      flags,
      signal
    );
  }
}
