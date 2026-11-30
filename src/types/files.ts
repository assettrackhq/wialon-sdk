import type { WialonDriverResource, WialonDriverResourceItem } from "./drivers";

export const WIALON_TACHO_STORAGE_TYPE = 2;
export const WIALON_TACHO_STORAGE_PATH = "/tachograph/";

export interface WialonFileListItem {
  n: string;
  s: number;
  ct: number;
  mt?: number;
}

export interface WialonFileListError {
  error: number;
}

export interface WialonFileListPayload {
  itemId: number;
  storageType?: number;
  path?: string;
  mask?: string;
  recursive?: 0 | 1;
  fullPath?: 0 | 1;
}

/** Params for a single file-storage operation (mkdir / rm / rmdir) on an item. */
export interface WialonFileStoragePayload {
  itemId: number;
  storageType: number;
  path: string;
}

export interface WialonTachoResource
  extends Pick<WialonDriverResource, "id" | "nm" | "uacl"> {
  drvrs?: Record<string, WialonDriverResourceItem>;
}

export interface WialonResourceFileList {
  resourceId: number;
  files: WialonFileListItem[];
  error?: number;
}
