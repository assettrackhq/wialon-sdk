# Core Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `call(service, params)`: low-level authenticated request helper.
- `batch(calls)`: executes multiple calls through `core/batch`.
- `searchItems(request)`: typed wrapper around `core/search_items`.
- `searchItem(id, flags)`: typed wrapper around `core/search_item`.
- `setSessionProperty(name, value)`: writes Wialon session properties.

## Example

```ts
const units = await sdk.core.searchItems({
  spec: {
    itemsType: "avl_unit",
    propName: "sys_name",
    propValueMask: "*",
    sortType: "sys_name",
  },
  flags: 0x1,
});
```
