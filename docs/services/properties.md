# Properties Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `readCustomProperties(itemId)`: reads `prp` from an item
- `updateCustomProperty(payload)`: writes one custom property
- `updateCustomProperties(payloads)`: writes many properties in one batch call

## Example

```ts
await sdk.properties.updateCustomProperty({
  itemId: 123,
  name: "app.theme",
  value: "dark",
});
```
