export interface WialonDriverResourceItem {
  id: number;
  n: string;
  c?: string;
  pwd?: string;
  p?: string;
  e?: string;
  ds?: string;
  jp?: Record<string, unknown>;
  ej?: string | Record<string, unknown>;
  ct?: number;
  mt?: number;
  r?: number;
  ck?: number;
  bu?: number;
  pu?: number;
  bt?: number;
  pos?: {
    y?: number;
    x?: number;
  };
  infr?: Record<string, number>;
}

export interface WialonDriverResource {
  id: number;
  nm: string;
  cls?: number;
  uacl?: number;
  drvrs?: Record<string, WialonDriverResourceItem>;
  [key: string]: unknown;
}

export interface WialonDriver {
  id: number;
  resourceId: number;
  resourceName: string;
  originalDriverId: number;
  /** Normalised to a string — consumers call `.toLowerCase()`/`.split()` on it. */
  name: string;
  code?: string;
  phone?: string;
  email?: string;
  hasManagePermission: boolean;
  createdTime?: number;
  modifiedTime?: number;
  boundUnit?: number;
  previousBoundUnit?: number;
  boundTime?: number;
  description?: string;
  customFields?: Record<string, string> | undefined;
  extendedJson?: string | Record<string, unknown>;
  position?: {
    latitude?: number | undefined;
    longitude?: number | undefined;
  };
  infringements?: Record<string, number>;
}

export interface WialonBindUnitDriverPayload {
  resourceId: number;
  unitId: number;
  driverId: number;
  time: number;
  mode?: number;
}

export interface WialonDriverBindingsPayload {
  resourceId: number;
  unitId?: number;
  driverId?: number;
  timeFrom?: number;
  timeTo?: number;
}

export interface WialonDriverBinding {
  d: number;
  u: number;
  bt: number;
  ut: number;
}

export interface WialonUnitDriversPayload {
  resourceId: number;
  timeFrom?: number;
  timeTo?: number;
}

export type WialonUnitDriverMap = Record<
  string,
  Array<{ d: number; bt: number; ut: number }>
>;

export interface WialonCleanupDriverIntervalPayload {
  resourceId: number;
  unitId: number;
  driverId: number;
  timeFrom: number;
  timeTo: number;
  mode?: number;
}
