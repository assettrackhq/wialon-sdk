# Architecture Overview

## Layers

- `src/core`: transport and session-aware service base classes
- `src/services`: reusable Wialon method groups
- `src/types`: public request/response contracts
- `src/utils`: small payload builders and response normalizers

## Principles

- Keep the SDK independent from React, Vite, TanStack and app state.
- Preserve direct access to raw Wialon endpoints.
- Wrap only stable usage patterns already proven in production.
- Prefer typed payloads over generic `any` maps.

## Session Model

- `WialonSdk` owns the current session id.
- `auth` service sets or clears the session.
- All authenticated services read the session from the same runtime.

## Transport Model

- Default requests go to `${host}/wialon/ajax.html`
- Geocoding goes to `${host}/gis_geocode`
- Both can be redirected to a custom proxy with `apiUrl` and `geocodeUrl`

## Parameter Reference

- Full parameter contract for all public service methods: [parameters.md](./parameters.md)
