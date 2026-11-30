# Auth Service

See also: [Parameter Matrix](../parameters.md).

## Methods

- `loginWithToken(payload)`: starts a session from a long-lived token and throws if Wialon does not return `eid`.
- `loginWithCredentials(payload)`: starts a session from username/password and throws if Wialon does not return `eid`.
- `loginWithAuthHash(payload)`: starts a session from Wialon auth hash and throws if Wialon does not return `eid`.
- `useSession(sid)`: adopts an already issued session id. Only the main id: a session restored this way carries no `gis_sid`, so geocoding needs one minted separately.
- `logout()`: closes the active session and clears every piece of local runtime state — session id, GIS session id and user id — even if the remote logout fails.

## Example

```ts
const session = await sdk.auth.loginWithToken({
  token: process.env.WIALON_TOKEN!,
});

console.log(session.sid);
console.log(session.user?.nm);
```
