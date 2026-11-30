export const WIALON_RESOURCE_GEOFENCE_FLAGS = 0x00101001;

export interface WialonZonePoint {
  x: number;
  y: number;
  r?: number;
}

export interface WialonZone {
  id: number;
  n: string;
  d?: string;
  t?: number;
  c?: number;
  p?: WialonZonePoint[];
  b?: { x1: number; y1: number; x2: number; y2: number };
}

export interface WialonZoneGroup {
  id: number;
  n: string;
  d?: string;
  zns?: number[];
}

export interface WialonResourceWithZones {
  id: number;
  nm: string;
  zl?: Record<string, WialonZone>;
  zg?: Record<string, WialonZoneGroup>;
}

export interface WialonGeocodePoint {
  lat: number;
  lng: number;
}

/**
 * The credentials `gis_geocode` authenticates with. It needs the GIS session id issued at login
 * next to the main one — and the user id, the way Wialon's own client sends it.
 */
export interface WialonGeocodeSession {
  sid: string;
  gisSid?: string;
  uid?: number | string;
}

export interface WialonGeocodeResult {
  lat: number;
  lon: number;
  text?: string;
  address?: {
    country?: string;
    region?: string;
    city?: string;
    street?: string;
    house?: string;
  };
}
