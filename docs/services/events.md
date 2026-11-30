# Events Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `load(request)`: raw typed wrapper for `events/load`
- `loadMany(requests)`: batched `events/load` through `core/batch`

## Typical Use Cases

- trips
- counters
- eco-driving
- speedings
- health-check
- custom KPI layers

## Example

```ts
const result = await sdk.events.load({
  itemId: 101,
  ivalType: 1,
  timeFrom,
  timeTo,
  selector: { timeFrom, timeTo, detalization: 239, expr: "*" },
  detectors: [{ type: "trips", filter1: 0 }],
  measure: 0,
});
```
