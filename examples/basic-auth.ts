import { WialonSdk } from "../src";

async function main() {
  const token = process.env.WIALON_TOKEN;
  if (!token) {
    throw new Error("Set WIALON_TOKEN before running this example.");
  }

  const sdk = new WialonSdk({
    ...(process.env.WIALON_HOST ? { host: process.env.WIALON_HOST } : {}),
  });

  const session = await sdk.auth.loginWithToken({ token });
  console.log("SID:", session.sid);
  console.log("User:", session.user?.nm);

  const units = await sdk.units.list({ flags: 0x1 });
  console.log("Units:", units.totalItemsCount);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
