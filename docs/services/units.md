# Units Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `list(overrides)`: lists units with a default `avl_unit` search spec and ignores injected `spec` overrides.
- `search(request)`: runs a custom unit search and requires `spec.itemsType === "avl_unit"`.
- `getById(id, flags)`: loads one unit by Wialon id.
- `calcLast(unitIds)`: loads latest mileage, engine hours, sensors and position via `unit/calc_last`.

## Example

```ts
const units = await sdk.units.list({ flags: 0x401 });
const unit = await sdk.units.getById(units.items[0]!.id, 0x401);
const counters = await sdk.units.calcLast([unit!.id]);
```
