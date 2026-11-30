import { WialonSdk } from "../src";

async function main() {
  const token = process.env.WIALON_TOKEN;
  const unitId = Number(process.env.WIALON_UNIT_ID);
  if (!token || !unitId) {
    throw new Error("Set WIALON_TOKEN and WIALON_UNIT_ID before running this example.");
  }

  const sdk = new WialonSdk({
    ...(process.env.WIALON_HOST ? { host: process.env.WIALON_HOST } : {}),
  });

  await sdk.auth.loginWithToken({ token });

  const now = Math.floor(Date.now() / 1000);
  const oneDay = 24 * 60 * 60;
  const trips = await sdk.trips.load({
    unitId,
    timeFrom: now - oneDay,
    timeTo: now,
  });

  const bucket = trips.selector?.trips?.["0"] ?? [];
  console.log("Trip count:", bucket.length);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
