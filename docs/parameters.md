# Parameter Matrix

This document is a quick reference for all public `WialonSdk` service methods and their parameters.

## auth

### `loginWithToken(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `payload.token` | `string` | yes | - | Wialon token (`token/login`). |
| `payload.fl` | `number` | no | `1` | Wialon login flags. |
| `payload.operateAs` | `string` | no | - | Sub-user login context. |

### `loginWithCredentials(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `payload.username` | `string` | yes | - | Login username (`core/login`). |
| `payload.password` | `string` | yes | - | Login password (`core/login`). |
| `payload.operateAs` | `string` | no | - | Sub-user login context. |

### `loginWithAuthHash(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `payload.authHash` | `string` | yes | - | Auth hash (`core/use_auth_hash`). |
| `payload.operateAs` | `string` | no | - | Sub-user login context. |

### `useSession(sid)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `sid` | `string` | yes | - | Existing session id. |

### `logout()`

No parameters.

## core

### `call(service, params)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `service` | `string` | yes | - | Wialon service name. |
| `params` | `object \| unknown[]` | no | `{}` | Raw params passed as-is. |

### `batch(calls, flags?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `calls` | `WialonBatchCall[]` | yes | - | Array of `{ svc, params }` calls, wrapped into the `{ params, flags }` envelope `core/batch` expects. |
| `flags` | `number` | no | `0` | Wialon batch flags. |

Entries Wialon could not execute come back as `{ error: N }` in their own position — error 1003
("no data for the selected interval") is a routine answer, not an exception. Narrow every entry
with the exported `isBatchError` before reading its success fields. `error: 0` is Wialon saying
"no error", so `isBatchError` treats it as a result, not a failure.

### `searchItems(request)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `request.spec` | `WialonSearchSpec` | yes | - | Search criteria. |
| `request.force` | `number` | no | `1` | Included automatically when omitted. |
| `request.flags` | `number` | no | `0x1` | Included automatically when omitted. |
| `request.from` | `number` | no | `0` | Included automatically when omitted. |
| `request.to` | `number` | no | `0` | Included automatically when omitted. |

### `searchItem(id, flags?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `number` | yes | - | Item id. |
| `flags` | `number` | no | `0x1` | Data flags. |

### `setSessionProperty(name, value)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `name` | `string` | yes | - | Sent as `propName`. |
| `value` | `string \| number` | yes | - | Sent as `propValue`. |

## units

### `list(overrides?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `overrides.flags` | `number` | no | `BASE \| LAST_MESSAGE_AND_LOCATION` | Unit data flags. |
| `overrides.force` | `number` | no | `1` | Search behavior. |
| `overrides.from` | `number` | no | `0` | Pagination start. |
| `overrides.to` | `number` | no | `0` | Pagination end. |
| `overrides.spec` | ignored | no | - | Explicitly ignored by design. |

### `search(request)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `request.spec.itemsType` | `"avl_unit"` | yes | - | Any other value throws. |
| `request.*` | `WialonSearchItemsRequest` | yes | - | Forwarded to `core/search_items`. |

### `getById(id, flags?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `id` | `number` | yes | - | Unit id. |
| `flags` | `number` | no | `0x1` | Data flags. |

### `calcLast(unitIds)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `unitIds` | `number[]` | yes | - | Sent as `itemIds`. |

## events

### `load(request)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `request` | `WialonEventsLoadRequest` | yes | - | Full `events/load` payload. |

### `loadMany(requests)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `requests` | `WialonEventsLoadRequest[]` | yes | - | Each request wrapped into `core/batch`. |

## trips

### `load(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `payload.unitId` | `number` | yes | - | Sent as `itemId`. |
| `payload.timeFrom` | `number` | yes | - | Unix seconds. |
| `payload.timeTo` | `number` | yes | - | Unix seconds. |
| `payload.detalization` | `number` | no | `239` | `selector.detalization`. |
| `payload.includeCounters` | `boolean` | no | `false` | Adds counters detector. |

### `loadMany(payloads)`

Same fields as `load`, but as an array.

### `updateStatus(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `unitId` | `number` | yes | - | Target unit. |
| `timeFrom` | `number` | yes | - | Interval start. |
| `timeTo` | `number` | yes | - | Interval end. |
| `status` | `"Business" \| "Personal" \| ""` | yes | - | Sent as `params.ui_text`. |
| `existingParams` | `WialonTripParams` | no | - | Merged before write. |
| `userName` | `string` | no | - | Sent as `params.un`. |
| `changedAt` | `number` | no | - | Sent as `params.tc`. |

### `updateNote(payload)`

Same as `updateStatus`, but `note` is required and sent as `params.nt`.

### `batchUpdateStatuses(payloads)` / `batchUpdateNotes(payloads)`

Arrays of `updateStatus` / `updateNote` payloads.

## drivers

### `list(includePermissions?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `includePermissions` | `boolean` | no | `true` | Controls permission metadata loading. |

### `getUnitDrivers(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `resourceId` | `number` | yes | - | Wialon resource id. |
| `timeFrom` | `number` | no | `0` | Unix seconds. |
| `timeTo` | `number` | no | `0` | Unix seconds. |

### `getDriverBindings(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `resourceId` | `number` | yes | - | Wialon resource id. |
| `unitId` | `number` | no | `0` | Optional filter. |
| `driverId` | `number` | no | `0` | Optional filter. |
| `timeFrom` | `number` | no | `0` | Unix seconds. |
| `timeTo` | `number` | no | `0` | Unix seconds. |

### `bindUnitDriver(payload)` / `unbindUnitDriver(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `resourceId` | `number` | yes | - | Wialon resource id. |
| `unitId` | `number` | yes | - | Unit id. |
| `driverId` | `number` | yes | - | Driver id. |
| `time` | `number` | yes | - | Unix seconds. |
| `mode` | `number` | no | `1` for bind, forced `0` for unbind | Binding mode. |

### `cleanupInterval(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `resourceId` | `number` | yes | - | Wialon resource id. |
| `unitId` | `number` | yes | - | Unit id. |
| `driverId` | `number` | yes | - | Driver id. |
| `timeFrom` | `number` | yes | - | Interval start. |
| `timeTo` | `number` | yes | - | Interval end. |
| `mode` | `number` | no | - | Optional cleanup mode. |

## geofences

### `listResourcesWithZones(flags?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `flags` | `number` | no | `WIALON_RESOURCE_GEOFENCE_FLAGS` | Resource data flags. |

### `getResource(resourceId, flags?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `resourceId` | `number` | yes | - | Resource id. |
| `flags` | `number` | no | `WIALON_RESOURCE_GEOFENCE_FLAGS` | Resource data flags. |

### `geocode(points, flags?, signal?)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `points` | `WialonGeocodePoint[]` | yes | - | `{ lat, lng }[]`, converted to Wialon `{ lat, lon }[]`. |
| `flags` | `string` | no | `"1255211008"` | Geocode flags. |
| `signal` | `AbortSignal` | no | - | Request cancellation. |

`gis_geocode` authenticates with the GIS session id (`gis_sid`) alongside the main `sid`, plus the
user id (`uid`); all three are taken from the session adopted at login. Wialon's "no data" answer
(error 1003) resolves to an empty array — any other `{ error: N }` body rejects with a
`WialonSdkError` carrying that code.

## properties

### `readCustomProperties(itemId)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `itemId` | `number` | yes | - | Reads `core/search_item` with `flags: 0x2`. |

### `updateCustomProperty(payload)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `itemId` | `number` | yes | - | Item id. |
| `name` | `string` | yes | - | Property key. |
| `value` | `string` | yes | - | Property value. |

### `updateCustomProperties(payloads)`

Array of `updateCustomProperty` payloads.

## reports

### `execReport(params)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `reportResourceId` | `number` | yes | - | Resource holding the template. |
| `reportTemplateId` | `number` | yes | - | Stored template id, or `0` when `reportTemplate` carries an ad-hoc one. |
| `reportObjectId` | `number` | yes | - | Unit, group or driver the report runs over. |
| `reportObjectSecId` | `number` | no | `0` | Secondary object, e.g. a driver within a unit. |
| `reportObjectIdList` | `number[]` | no | - | Runs one template over several objects. |
| `interval` | `{ from, to, flags }` | yes | - | Unix seconds plus Wialon's interval flags. |
| `reportTemplate` | `object` | no | - | An ad-hoc template Wialon has not stored. |

Wialon keeps one report result per session — call `cleanupResult()` before executing another.

### `getResultRows(tableIndex, indexFrom, indexTo)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `tableIndex` | `number` | yes | - | Index into `reportResult.tables`. |
| `indexFrom` | `number` | yes | - | First row. |
| `indexTo` | `number` | yes | - | Last row, exclusive. |

### `getReportTables()` / `getReportStatus()` / `applyReportResult()` / `cleanupResult()`

No parameters. `getReportTables` lists every table template the account offers; `getReportStatus`
and `applyReportResult` cover a report that renders asynchronously.

## messages

### `loadInterval(params)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `itemId` | `number` | yes | - | Unit id. |
| `timeFrom` / `timeTo` | `number` | yes | - | Unix seconds. |
| `flags` | `number` | yes | - | Message kind: `1` is a data message. |
| `flagsMask` | `number` | yes | - | Mask the kind is matched under; `0` for data messages. A `0xff00` mask matches none of them. |
| `loadCount` | `number` | yes | - | How many messages to return. |

### `loadLast(params)`

| Field | Type | Required | Default | Notes |
| --- | --- | --- | --- | --- |
| `itemId` | `number` | yes | - | Unit id. |
| `lastCount` | `number` | yes | - | How many of the most recent messages. |
| `flags` / `flagsMask` | `number` | yes | - | As above. |
| `lastTime` | `number` | no | now | Point to count back from. |
| `loadCount` | `number` | no | `lastCount` | How many to return. |

### `unload()`

No parameters. Releases the message buffer the session is holding.
