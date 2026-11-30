import { WialonService } from "../core/WialonService";
import { WIALON_RESOURCE_DATA_FLAGS } from "../types/common";
import type {
  WialonFileListError,
  WialonFileListItem,
  WialonFileListPayload,
  WialonFileStoragePayload,
  WialonResourceFileList,
  WialonTachoResource,
} from "../types/files";
import {
  WIALON_TACHO_STORAGE_PATH,
  WIALON_TACHO_STORAGE_TYPE,
} from "../types/files";
import { buildBatchParams, isBatchError } from "../utils/batch";

const RESOURCE_FLAGS =
  WIALON_RESOURCE_DATA_FLAGS.BASE | WIALON_RESOURCE_DATA_FLAGS.DRIVERS;

export class FilesService extends WialonService {
  listTachoResources(): Promise<{ items?: WialonTachoResource[] }> {
    return this.call("core/search_items", {
      spec: {
        itemsType: "avl_resource",
        propName: "sys_name",
        propValueMask: "*",
        sortType: "sys_name",
      },
      force: 1,
      flags: RESOURCE_FLAGS,
      from: 0,
      to: 0,
    });
  }

  async listFiles(payload: WialonFileListPayload): Promise<WialonFileListItem[]> {
    return this.call("file/list", {
      storageType: WIALON_TACHO_STORAGE_TYPE,
      path: WIALON_TACHO_STORAGE_PATH,
      mask: "*",
      recursive: 0,
      fullPath: 0,
      ...payload,
    });
  }

  /** List entries at a path in a unit's file storage (`file/list`). */
  listDir(payload: WialonFileStoragePayload): Promise<unknown> {
    return this.call("file/list", {
      mask: "*",
      // Ints, not booleans: `file/list` reads these as numbers, and `listFiles` above has always
      // sent 0/1. Sending `false` here was the one call shape that disagreed with the rest.
      recursive: 0,
      fullPath: 0,
      ...payload,
    });
  }

  /** Create a directory in a unit's file storage (`file/mkdir`). */
  makeDir(payload: WialonFileStoragePayload): Promise<unknown> {
    return this.call("file/mkdir", payload);
  }

  /** Remove a single file from a unit's file storage (`file/rm`). */
  removeFile(payload: WialonFileStoragePayload): Promise<unknown> {
    return this.call("file/rm", payload);
  }

  /** Remove a directory (and its contents) from a unit's file storage (`file/rmdir`). */
  removeDir(payload: WialonFileStoragePayload): Promise<unknown> {
    return this.call("file/rmdir", payload);
  }

  async listTachoFiles(resourceIds: number[]): Promise<WialonResourceFileList[]> {
    if (resourceIds.length === 0) {
      return [];
    }

    const response = await this.call<Array<WialonFileListItem[] | WialonFileListError>>(
      "core/batch",
      buildBatchParams(
        resourceIds.map((itemId) => ({
          svc: "file/list",
          params: {
            itemId,
            storageType: WIALON_TACHO_STORAGE_TYPE,
            path: WIALON_TACHO_STORAGE_PATH,
            mask: "*",
            recursive: 0,
            fullPath: 0,
          },
        }))
      ),
    );

    return resourceIds.map((resourceId, index) => {
      const item = response[index];
      return {
        resourceId,
        files: Array.isArray(item) ? item : [],
        ...(isBatchError(item) ? { error: item.error } : {}),
      };
    });
  }
}
