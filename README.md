<div align="center">

# Wialon SDK for TypeScript

**Typed client for the Wialon Remote API: token login, units, trips, drivers, geofences, reports and messages. Runs in Node.js, edge runtimes and the browser.**

[![npm](https://img.shields.io/npm/v/wialon-sdk?color=cb3837&logo=npm)](https://www.npmjs.com/package/wialon-sdk)
[![CI](https://github.com/assettrackhq/wialon-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/assettrackhq/wialon-sdk/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](https://github.com/assettrackhq/wialon-sdk/blob/main/LICENSE)

[Documentation](https://theassettrack.com/wialon-api/sdk/) ·
[Wialon API guide](https://theassettrack.com/wialon-api/) ·
[Error codes](https://theassettrack.com/wialon-api/errors/) ·
[Examples](https://github.com/assettrackhq/wialon-sdk/tree/main/examples) ·
[Report a bug](https://github.com/assettrackhq/wialon-sdk/issues)

</div>

```bash
npm install wialon-sdk
```

```ts
import { WialonSdk } from "wialon-sdk";

const sdk = new WialonSdk();
await sdk.auth.loginWithToken({ token: process.env.WIALON_TOKEN! });

const units = await sdk.units.list({ flags: 0x401 }); // base info + last position
console.log(units.totalItemsCount);
```

## Contents

- [Wialon API: quick answers](#wialon-api-quick-answers)
- [Features](#features)
- [Quick start](#quick-start)
- [Services](#services)
- [Configuration](#configuration)
- [Error handling](#error-handling)
- [Examples](#examples)
- [Documentation](#documentation)
- [Development](#development)

## Wialon API: quick answers

Short answers to the questions people search for before their first Wialon integration. Each links to a longer, sourced reference on [theassettrack.com](https://theassettrack.com/wialon-api/).

<details open>
<summary><b>Where is the Wialon API documentation?</b></summary>

In two places that no longer agree:

- [help.wialon.com/en/api](https://help.wialon.com/en/api) is maintained. Take every limit and quota from here.
- [sdk.wialon.com](https://sdk.wialon.com/wiki/en/kit/remoteapi/apiref/apiref) marks itself as unsupported, but it is still the deepest reference for commands, parameters and response formats.

The old developer forum is gone: every forum URL redirects to the help.wialon.com homepage.
→ [Where the Wialon API docs live](https://theassettrack.com/wialon-api/)

</details>

<details>
<summary><b>How do I get a Wialon API token?</b></summary>

Send the account owner to `https://{host}/login.html` with `access_type`, `duration` and `response_type=token`. After they approve, the 72-character token comes back on the redirect.

Always set `access_type`. The default `0x100` grants online tracking only, and every data read then fails with error 7. For a read-only integration use `768` (`0x100 | 0x200`, passed in decimal).
→ [Wialon token and login](https://theassettrack.com/wialon-api/token/)

```ts
await sdk.auth.loginWithToken({ token: process.env.WIALON_TOKEN! }); // svc=token/login
```

</details>

<details>
<summary><b>Is there a Wialon API key?</b></summary>

No. Wialon has no static API key. The long-lived credential is a **token**: `token/login` exchanges it for a session id (`sid`), and the session is sent with every call. A token is deleted after **100 days without use**, even when its duration is unlimited.
→ [Tokens and the 100-day rule](https://theassettrack.com/wialon-api/token/)

</details>

<details>
<summary><b>Can I log in to the Wialon API with a username and password?</b></summary>

Only on legacy and self-hosted setups. `core/login` with a username and password stopped being the supported scheme on 1 October 2015, but it still turns up in old sample code. The SDK keeps `loginWithCredentials` for those cases. Use `loginWithToken` for anything new.
→ [Wialon authorization](https://theassettrack.com/wialon-api/token/)

</details>

<details>
<summary><b>What does Wialon API error 7 mean?</b></summary>

`7` is **access denied**, almost always a token created without view rights (the `0x100` default). Retrying does not help: issue a new token with `access_type=768` or wider.

| Code | Meaning | What to do |
| --- | --- | --- |
| `1` | Invalid session | Log in once, then replay the call |
| `4` | Invalid input | Read the `reason` field and fix the request |
| `7` | Access denied | New token with wider `access_type` |
| `10` | Too many concurrent requests | Back off and lower concurrency |

→ [Full Wialon error code table](https://theassettrack.com/wialon-api/errors/)

</details>

<details>
<summary><b>What are the Wialon API rate limits?</b></summary>

- **Per session:** 10 concurrent requests, of which 3 may be heavy (message loading, report execution).
- **Per IP:** 10 failed and 120 successful logins per minute. Going over gets the IP temporarily blocked.
- Message loading and report execution also have their own quotas.

→ [Limits behind each error code](https://theassettrack.com/wialon-api/errors/)

</details>

<details>
<summary><b>Is there an official Wialon SDK for Node.js or TypeScript?</b></summary>

Gurtam publishes SDKs on sdk.wialon.com built around the browser `wialon.js` library. This package is an independent, typed alternative: plain `fetch`, ESM and CommonJS builds, no globals, and it runs in Node 18+, edge runtimes and the browser.
→ [Wialon TypeScript SDK](https://theassettrack.com/wialon-api/sdk/)

</details>

## Features

- **Typed services** for auth, units, trips, drivers, geofences, events, custom properties, maintenance, files, reports and messages.
- **Session handling**: token, auth-hash and legacy login, adopting an existing session, logout, and the separate GIS session that geocoding needs.
- **Correct wire format**: form-encoded `POST` with `svc` and `params`, flags sent as decimal numbers.
- **Request de-duplication**: identical reads already in flight share one response.
- **Typed errors**: every failure is a `WialonSdkError` with the Wialon `code`, the failed command and the HTTP status.
- **Raw escape hatch**: `sdk.core.call()` and `sdk.core.batch()` for any command without a typed wrapper.
- **Runs anywhere `fetch` does**: Node 18+, Bun, Deno, Cloudflare Workers, browsers. Zero runtime dependencies, ESM and CJS.
- **Proxy-friendly**: route calls through your own backend with `apiUrl`, so the token never reaches the browser.

## Quick start

Install with your package manager:

```bash
npm install wialon-sdk    # or: pnpm add / yarn add / bun add wialon-sdk
```

Log in, list units and load one day of trips:

```ts
import { WialonSdk } from "wialon-sdk";

const sdk = new WialonSdk({ host: "https://hst-api.wialon.com" });

// 1. Exchange the token for a session.
const session = await sdk.auth.loginWithToken({ token: process.env.WIALON_TOKEN! });
console.log(`Logged in as ${session.user?.nm}`);

// 2. List units with base info and last position.
const units = await sdk.units.list({ flags: 0x401 });
const unit = units.items[0];
if (!unit) throw new Error("No units visible to this token.");

// 3. Load one day of trips for that unit (Unix seconds).
const trips = await sdk.trips.load({
  unitId: unit.id,
  timeFrom: 1711929600,
  timeTo: 1712016000,
});

// 4. Close the session.
await sdk.auth.logout();
```

The SDK sends flags as numbers, so `0x401` in TypeScript reaches the API as `1025`. The Remote API rejects hex values in JSON.

## Services

Every service hangs off the `WialonSdk` instance (`sdk.units`, `sdk.trips`, …) and reuses its session.

| Service | Methods | Wialon commands |
| --- | --- | --- |
| `auth` | `loginWithToken`, `loginWithAuthHash`, `loginWithCredentials`, `useSession`, `logout` | `token/login`, `core/use_auth_hash`, `core/login`, `core/logout` |
| `core` | `call`, `batch`, `searchItems`, `searchItem`, `setSessionProperty` | any `svc`, `core/batch`, `core/search_items`, `core/search_item`, `core/set_session_property` |
| `units` | `list`, `search`, `getById`, `calcLast` | `core/search_items`, `core/search_item`, `unit/calc_last` |
| `events` | `load`, `loadMany` | `events/load`, `core/batch` |
| `trips` | `load`, `loadMany`, `updateStatus`, `updateNote`, `batchUpdateStatuses`, `batchUpdateNotes` | `events/load`, `unit/update_event_data`, `core/batch` |
| `drivers` | `list`, `getUnitDrivers`, `getDriverBindings`, `bindUnitDriver`, `unbindUnitDriver`, `cleanupInterval` | `resource/get_unit_drivers`, `resource/get_driver_bindings`, `resource/bind_unit_driver`, `resource/cleanup_driver_interval` |
| `geofences` | `listResourcesWithZones`, `getResource`, `geocode` | `core/search_items`, `core/search_item`, `gis_geocode` |
| `properties` | `readCustomProperties`, `updateCustomProperty`, `updateCustomProperties` | `core/search_item`, `item/update_custom_property`, `core/batch` |
| `maintenance` | `readIntervals`, `updateInterval`, `batchUpdateIntervals`, `registerEvent`, `loadEvents`, `deleteLoadedMessage` | `unit/update_service_interval`, `unit/registry_maintenance_event`, `messages/load_interval` |
| `files` | `listFiles`, `listDir`, `makeDir`, `removeFile`, `removeDir`, `listTachoResources`, `listTachoFiles` | `file/list`, `file/mkdir`, `file/rm`, `file/rmdir`, `core/search_items` |
| `reports` | `execReport`, `getResultRows`, `getReportTables`, `getReportStatus`, `applyReportResult`, `exportResult`, `cleanupResult` | `report/exec_report`, `report/get_result_rows`, `report/get_report_tables`, `report/export_result`, `report/cleanup_result` |
| `messages` | `loadInterval`, `loadLast`, `unload` | `messages/load_interval`, `messages/load_last`, `messages/unload` |

Every method has JSDoc and typed parameters, so your editor shows the details inline. A written reference is in [docs/parameters.md](https://github.com/assettrackhq/wialon-sdk/blob/main/docs/parameters.md).

## Configuration

```ts
const sdk = new WialonSdk({
  host: "https://hst-api.wialon.com",
  apiUrl: "https://your-backend.example.com/api/wialon",
  timeoutMs: 30_000,
  fetch: customFetch,
});
```

All options are optional.

| Option | Default | Description |
| --- | --- | --- |
| `host` | `https://hst-api.wialon.com` | Wialon host. Set it for Wialon Local or a regional data center. |
| `apiUrl` | `{host}/wialon/ajax.html` | Endpoint for authenticated calls, e.g. your own proxy that keeps the token server-side. |
| `gisHost` | `https://geocode-maps.wialon.com` | GIS host for `gis_geocode`. The account's API host is appended as the path. |
| `geocodeUrl` | — | Full `gis_geocode` URL. Overrides `gisHost`. |
| `timeoutMs` | `30000` | Per-request timeout in milliseconds. |
| `fetch` | global `fetch` | Custom fetch for retries, tracing or tests. |

### Request de-duplication

Identical reads already in flight share one response. This applies by default to `core/search_item`, `core/search_items`, `core/get_account_data`, `core/get_hw_types`, `events/load`, `file/list`, `messages/load_interval`, `unit/calc_last`, `resource/get_unit_drivers` and `resource/get_driver_bindings`.

- Writes are never de-duplicated.
- Requests with an `AbortSignal` are never de-duplicated.
- Pass `{ dedupe: true }` or `{ dedupe: false }` to override it per request.

De-duplication saves requests but does not raise the per-session limit. For bulk extraction, give each worker its own `WialonSdk` instance and its own session.

## Error handling

Every failure is thrown as a `WialonSdkError`:

| Property | Contents |
| --- | --- |
| `code` | Wialon error code, or `-1` for network errors, HTTP errors and timeouts |
| `service` | The Wialon command (`svc`) that failed, e.g. `core/search_items` |
| `status` | HTTP status, when the failure was an HTTP error |
| `cause` | The original error, for network errors and timeouts |

```ts
import { WialonSdkError } from "wialon-sdk";

try {
  await sdk.units.list({ flags: 0x1 });
} catch (error) {
  if (error instanceof WialonSdkError && error.code === 1) {
    await sdk.auth.loginWithToken({ token }); // invalid session: log in once, then replay
  }
  throw error;
}
```

The SDK does not retry on its own, because the right response depends on the code:

- `1`: log in again once, then replay.
- `4`, `7`, `8`: terminal. Retrying them only uses up the per-IP login limit.
- `10`, `1004`: back off and lower concurrency.

The [Wialon API errors guide](https://theassettrack.com/wialon-api/errors/) has the full table and a retry classification you can copy.

**Cancellation and timeouts.** A request cancelled through your `AbortSignal` rejects with the original `AbortError`, not wrapped, so query libraries can tell a cancellation from a failure. A request that runs past `timeoutMs` is a failure: it arrives as a `WialonSdkError` with code `-1` and a `TimeoutError` as its `cause`.

## Examples

| File | Shows |
| --- | --- |
| [`examples/basic-auth.ts`](https://github.com/assettrackhq/wialon-sdk/blob/main/examples/basic-auth.ts) | Token login and unit count |
| [`examples/trips-report.ts`](https://github.com/assettrackhq/wialon-sdk/blob/main/examples/trips-report.ts) | One day of trips for a unit |

Run them from a clone of the repository:

```bash
WIALON_TOKEN=... npx tsx examples/basic-auth.ts
```

## Documentation

- **Guide:** [theassettrack.com/wialon-api/sdk](https://theassettrack.com/wialon-api/sdk/)
- **Wialon API notes:** [token and login](https://theassettrack.com/wialon-api/token/) · [error codes](https://theassettrack.com/wialon-api/errors/) · [units](https://theassettrack.com/wialon-api/units/) · [reports](https://theassettrack.com/wialon-api/reports/) · [notifications](https://theassettrack.com/wialon-api/notifications/) · [Postman](https://theassettrack.com/wialon-api/postman/)
- **In the repository:** [architecture](https://github.com/assettrackhq/wialon-sdk/blob/main/docs/overview.md) · [method parameters](https://github.com/assettrackhq/wialon-sdk/blob/main/docs/parameters.md)
- **API reference:** `npm run docs` writes TypeDoc output to `docs/api/`.

## Development

```bash
git clone https://github.com/assettrackhq/wialon-sdk.git
cd wialon-sdk
npm install
npm run check-types && npm run lint && npm test && npm run build
```

```text
src/
├── client/     WialonSdk facade
├── core/       transport and session-aware base classes
├── errors/     WialonSdkError
├── services/   public service modules
├── types/      request and response contracts
└── utils/      payload builders and normalizers
```

## Roadmap

- [ ] Notifications (`resource/update_notification`) and retranslators
- [ ] Optional retry policy built on the error classification
- [ ] Token lifecycle helpers (`token/update`, refresh before the 100-day limit)
- [ ] Automated npm releases

## Contributing

Issues and pull requests are welcome. Keep the SDK transport-focused: typed methods, no UI or state-management dependencies, and it has to work both against a Wialon host directly and through a proxy. A new method needs JSDoc, a test, and an entry in `docs/parameters.md`.

## Need the integration built?

The SDK is the transport layer. If you would rather not build the sync, retries and mapping on top of it yourself, Asset Track builds Wialon integrations to ERP, TMS, CMMS and BI: a fixed quote after a free 30-minute call, with the source code and a runbook at handover. See [Wialon integration](https://theassettrack.com/wialon-integration/).

## Related

- [Wialon MCP server](https://github.com/assettrackhq/wialon-mcp): ask your Wialon fleet questions from Claude, ChatGPT, Cursor or Codex
- [Wialon API guide](https://theassettrack.com/wialon-api/): independent notes on the Remote API, with every claim sourced
- [Asset Track](https://theassettrack.com/): data infrastructure for Wialon partners

Not affiliated with Gurtam. Wialon is a trademark of Gurtam.

## License

[MIT](https://github.com/assettrackhq/wialon-sdk/blob/main/LICENSE)
