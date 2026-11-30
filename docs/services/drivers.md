# Drivers Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `list(includePermissions)`: flattens resource drivers into a reusable driver list
- `getUnitDrivers(payload)`: returns unit-to-driver bindings
- `getDriverBindings(payload)`: normalizes binding events into intervals and throws on malformed payloads
- `bindUnitDriver(payload)`: binds driver to unit
- `unbindUnitDriver(payload)`: unbinds driver from unit
- `cleanupInterval(payload)`: removes driver interval via Wialon cleanup API, including optional cleanup `mode`

## Example

```ts
const drivers = await sdk.drivers.list();

await sdk.drivers.bindUnitDriver({
  resourceId: drivers[0]!.resourceId,
  unitId: 101,
  driverId: drivers[0]!.originalDriverId,
  time: Math.floor(Date.now() / 1000),
});
```

## Driver ids

`WialonDriver.id` is the resource id with the driver id appended in six digits, so one number
identifies a driver across the whole account. Six digits is the whole budget: a larger driver id
shifts the boundary and two different pairs can encode to the same number, so `list()` throws
rather than hand back an id that silently attributes one driver's work to another. `resourceId`
and `originalDriverId` carry the unencoded pair.
