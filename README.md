<div align="center">

# Wialon SDK for TypeScript

**Typed client for the Wialon Remote API — token login, units, trips, drivers, geofences, reports and messages, for Node.js and the browser.**

[![npm](https://img.shields.io/npm/v/@assettrack/wialon-sdk?color=cb3837&logo=npm)](https://www.npmjs.com/package/@assettrack/wialon-sdk)
[![CI](https://github.com/assettrackhq/wialon-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/assettrackhq/wialon-sdk/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)

[Documentation](https://theassettrack.com/wialon-api/sdk/) ·
[Wialon API guide](https://theassettrack.com/wialon-api/) ·
[Error codes](https://theassettrack.com/wialon-api/errors/) ·
[Examples](./examples) ·
[Report a bug](https://github.com/assettrackhq/wialon-sdk/issues)

</div>

```ts
import { WialonSdk } from "@assettrack/wialon-sdk";

const sdk = new WialonSdk();
await sdk.auth.loginWithToken({ token: process.env.WIALON_TOKEN! });

const units = await sdk.units.list({ flags: 0x401 });
```

## Wialon API: quick answers

Short answers to the questions people search for before they write their first Wialon integration. Each one links to a longer reference on [theassettrack.com](https://theassettrack.com/wialon-api/).

<details open>
<summary><b>Where is the Wialon API documentation?</b></summary>

In two places that no longer agree. [help.wialon.com/en/api](https://help.wialon.com/en/api) is the maintained site and the source for every limit and quota. [sdk.wialon.com](https://sdk.wialon.com/wiki/en/kit/remoteapi/apiref/apiref) marks itself as unsupported but still has the deepest reference for commands, parameters and response formats. The old developer forum is gone: every URL redirects to the help.wialon.com homepage. → [Where the Wialon API docs live](https://theassettrack.com/wialon-api/)

</details>

<details>
<summary><b>How do I get a Wialon API token?</b></summary>

Send the account owner to `https://{host}/login.html` with `access_type`, `duration` and `response_type=token`. After they approve, the token (72 characters) comes back on the redirect. Set `access_type` explicitly: the default `0x100` grants online tracking only. For a read-only integration ask for `768` (`0x100 | 0x200`, written in decimal). → [Wialon token and login](https://theassettrack.com/wialon-api/token/)

```ts
await sdk.auth.loginWithToken({ token: process.env.WIALON_TOKEN! }); // svc=token/login
```

</details>

<details>
<summary><b>Is there a Wialon API key?</b></summary>

No. Wialon has no static API key. The long-lived credential is a **token**: you exchange it for a session (`sid`) with `token/login`, and that session is sent with every call. A token is deleted after **100 days without use**, even when its duration is infinite, so refresh it on a schedule. → [Tokens and the 100-day rule](https://theassettrack.com/wialon-api/token/)

</details>

<details>
<summary><b>How do I log in to the Wialon API with a username and password?</b></summary>

The current scheme is token-based. `core/login` with a username and password was valid only until 1 October 2015. It still turns up in old sample code. The SDK keeps `loginWithCredentials` for legacy and self-hosted setups. Use `loginWithToken` for anything new. → [Wialon authorization](https://theassettrack.com/wialon-api/token/)

</details>

<details>
<summary><b>What does Wialon API error 7 mean?</b></summary>

`7` is **access denied**. It is almost always a token created without view rights (the `0x100` default). Retrying does not help: issue a new token with `access_type=768` or wider. Error `1` is an invalid session (log in once, then replay). Error `4` is invalid input (read the `reason` field). → [Full Wialon error code table](https://theassettrack.com/wialon-api/errors/)

</details>

<details>
<summary><b>What are the Wialon API rate limits?</b></summary>

Per session: 10 concurrent requests, 3 of them heavy (message loading, reports). Per IP: 10 failed and 120 successful logins per minute. Going over the login limits gets the IP temporarily blocked. Message loading and report execution have their own quotas. → [Limits behind each error code](https://theassettrack.com/wialon-api/errors/)

</details>

<details>
<summary><b>Is there an official Wialon SDK for Node.js or TypeScript?</b></summary>

Gurtam ships JavaScript and other SDKs on sdk.wialon.com, built around the browser `wialon.js` library. This package is an independent, typed alternative: plain `fetch`, ESM and CommonJS builds, no globals, and it works in Node 18+, edge runtimes and the browser. → [Wialon TypeScript SDK](https://theassettrack.com/wialon-api/sdk/)

</details>

## Features

- **Typed services** for auth, units, trips, drivers, geofences, events, custom properties, maintenance, files, reports and messages.
- **Session handling**: token, auth-hash and legacy login, session adoption and logout, plus the separate GIS session for geocoding.
- **Correct wire format**: `POST` form-encoded `svc` + `params`, as the Remote API requires.
- **Request de-duplication**: identical reads already in flight share one response.
- **Typed errors**: every failure is a `WialonSdkError` with the Wialon `code`, the `svc` and the HTTP status.
- **Raw escape hatch**: `sdk.core` for any endpoint without a typed wrapper yet, including `core/batch`.
- **Runs anywhere `fetch` does**: Node 18+, Bun, Deno, Cloudflare Workers, browsers. Zero runtime dependencies. ESM + CJS.
- **Proxy-friendly**: send calls through your own backend with `apiUrl`.

## Install

```bash
npm install @assettrack/wialon-sdk
```

```bash
pnpm add @assettrack/wialon-sdk   # or: yarn add / bun add
```

## Quick start

```ts
import { WialonSdk } from "@assettrack/wialon-sdk";

const sdk = new WialonSdk({ host: "https://hst-api.wialon.com" });

// 1. Exchange the token for a session.
const session = await sdk.auth.loginWithToken({ token: process.env.WIALON_TOKEN! });
console.log(`Logged in as ${session.user?.nm}`);

// 2. List units with base info and last position.
const units = await sdk.units.list({ flags: 0x401 });
const unit = units.items[0];
if (!unit) throw new Error("No units visible to this token.");

// 3. Load one day of trips for that unit.
const trips = await sdk.trips.load({
  unitId: unit.id,
  timeFrom: 1711929600,
  timeTo: 1712016000,
});

await sdk.auth.logout();
```

The SDK sends flags as numbers, so a hex literal such as `0x401` in TypeScript reaches the API as the decimal `1025`. The Remote API does not accept hex strings.

## Services

| Service | What it does | Wialon endpoints |
| --- | --- | --- |
| `auth` | Start, adopt and close sessions | `token/login`, `core/use_auth_hash`, `core/login`, `core/logout` |
| `core` | Raw authenticated calls and batching | `core/search_items`, `core/search_item`, `core/batch`, `core/set_session_property` |
| `units` | Find units, read last position and messages | `core/search_items`, `core/search_item` |
| `events` | Load detector events | `events/load`, `core/batch` |
| `trips` | Load trips and update trip data | `events/load`, `unit/update_event_data`, `core/batch` |
| `drivers` | List drivers, bindings, bind/unbind | `resource/get_unit_drivers`, `resource/get_driver_bindings`, `resource/bind_unit_driver`, `resource/cleanup_driver_interval` |
| `geofences` | Resources, zones and reverse geocoding | `core/search_items`, `core/search_item`, `gis_geocode` |
| `properties` | Read and write custom item properties | `core/search_item`, `item/update_custom_property`, `core/batch` |
| `maintenance` | Service intervals and maintenance events | `unit/update_service_interval`, `unit/registry_maintenance_event`, `messages/load_interval` |
| `files` | Unit and resource file storage, tachograph files | `file/list`, `file/mkdir`, `file/rm`, `file/rmdir` |
| `reports` | Run reports, page through rows, export the rendered file | `report/exec_report`, `report/get_report_tables`, `report/get_result_rows`, `report/export_result`, `report/cleanup_result` |
| `messages` | Raw message history for a unit | `messages/load_interval`, `messages/load_last`, `messages/unload` |

Method-by-method parameters are in [docs/parameters.md](./docs/parameters.md). Each service has its own page in [docs/services](./docs/services).

## Configuration

```ts
const sdk = new WialonSdk({
  host: "https://hst-api.wialon.com",
  apiUrl: "https://your-backend.example.com/api/wialon",
  timeoutMs: 30_000,
  fetch: customFetch,
});
```

| Option | Default | Description |
| --- | --- | --- |
| `host` | `https://hst-api.wialon.com` | Wialon host. Use your own for Wialon Local or a regional data center. |
| `apiUrl` | `{host}/wialon/ajax.html` | Override for authenticated calls, e.g. a proxy that keeps the token server-side. |
| `gisHost` | `https://geocode-maps.wialon.com` | GIS host for `gis_geocode`. The account's API host is appended as the path. |
| `geocodeUrl` | — | Full `gis_geocode` URL, bypassing `gisHost`. |
| `timeoutMs` | `30000` | Per-request timeout. |
| `fetch` | global `fetch` | Custom fetch for retries, tracing or tests. |

### Request de-duplication

Identical reads already in flight share one response: `core/search_item(s)`, `events/load`, `file/list`, `messages/load_interval`, `unit/calc_last` and the driver-binding reads. Writes are never de-duplicated. Pass `{ dedupe: true }` or `{ dedupe: false }` per request to override.

## Error handling

```ts
import { WialonSdkError } from "@assettrack/wialon-sdk";

try {
  await sdk.units.list({ flags: 0x1 });
} catch (error) {
  if (error instanceof WialonSdkError && error.code === 1) {
    await sdk.auth.loginWithToken({ token }); // invalid session: log in once, then replay
  }
  throw error;
}
```

Not every code deserves a retry. `7`, `8` and `4` are terminal. `1` needs one re-login. `10` and `1004` need backoff and lower concurrency. The [Wialon API errors guide](https://theassettrack.com/wialon-api/errors/) has the full table and a retry classification you can copy.

`code` is `-1` for failures below Wialon (network errors, HTTP statuses, which also set `status`), and the original failure is kept as `cause`. One exception, on purpose: a request cancelled through your `AbortSignal` rejects with that `AbortError` untouched, so query libraries can tell a cancellation from a failure. A request that runs past `timeoutMs` is a failure and arrives wrapped, with a `TimeoutError` as its `cause`.

## Examples

| File | Shows |
| --- | --- |
| [`examples/basic-auth.ts`](./examples/basic-auth.ts) | Token login and unit count |
| [`examples/trips-report.ts`](./examples/trips-report.ts) | One day of trips for a unit |

```bash
WIALON_TOKEN=... npx tsx examples/basic-auth.ts
```

## Documentation

- **Guide:** [theassettrack.com/wialon-api/sdk](https://theassettrack.com/wialon-api/sdk/)
- **Wialon API reference notes:** [token & login](https://theassettrack.com/wialon-api/token/) · [error codes](https://theassettrack.com/wialon-api/errors/) · [units](https://theassettrack.com/wialon-api/units/) · [reports](https://theassettrack.com/wialon-api/reports/) · [notifications](https://theassettrack.com/wialon-api/notifications/) · [Postman](https://theassettrack.com/wialon-api/postman/)
- **In this repo:** [architecture](./docs/overview.md) · [parameters](./docs/parameters.md) · [services](./docs/services)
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

Issues and pull requests are welcome. Keep the SDK transport-focused: typed methods, no UI or state-management dependencies, and it has to work both against a Wialon host directly and through a proxy. A new method needs JSDoc, a test, and a line in `docs/services`.

## Related

- [Wialon API guide](https://theassettrack.com/wialon-api/): independent notes on the Remote API, with every claim sourced
- [Asset Track](https://theassettrack.com/): data infrastructure for Wialon partners

Not affiliated with Gurtam. Wialon is a trademark of Gurtam.

## License

[MIT](./LICENSE)
