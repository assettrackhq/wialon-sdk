# Trips Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `load(payload)`: loads trips for one unit using `events/load`
- `loadMany(payloads)`: loads trips for multiple units through `core/batch`, preserving `includeCounters` per payload
- `updateStatus(payload)`: writes `ui_text` for one trip
- `updateNote(payload)`: writes `nt` for one trip
- `batchUpdateStatuses(payloads)`: bulk status update
- `batchUpdateNotes(payloads)`: bulk note update

## Example

```ts
await sdk.trips.updateStatus({
  unitId: 101,
  timeFrom,
  timeTo,
  status: "Business",
  userName: "dispatch.bot",
});
```
