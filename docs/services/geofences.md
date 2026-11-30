# Geofences Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `listResourcesWithZones(flags)`: loads resources together with zones and groups
- `getResource(resourceId, flags)`: loads one resource with zone payload
- `geocode(points, flags)`: reverse-geocodes coordinates through `gis_geocode`

## Example

```ts
const resources = await sdk.geofences.listResourcesWithZones();
const addresses = await sdk.geofences.geocode([{ lat: 53.9, lng: 27.56 }]);
```
