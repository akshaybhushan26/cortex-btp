// Run from the repo root with npm run phone. Only the API process gets the PIN.
const { spawn } = require("node:child_process");
const { randomInt } = require("node:crypto");
const { createServer } = require("node:http");
const { networkInterfaces } = require("node:os");
const { resolve } = require("node:path");
const { toQR } = require("toqr");
const root = resolve(__dirname, "../..");
const live = process.argv.includes("--live");
const expoEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) =>
      !key.includes("OPENAI") &&
      !["EMBEDDING_MODEL", "CORTEX_PHONE_PIN"].includes(key),
  ),
);
const interfaces = networkInterfaces();
const candidates = Object.entries(interfaces)
  .filter(([name]) => /^en\d+$/.test(name))
  .sort()
  .flatMap(([, entries]) => entries);
const address = candidates.find(
  (x) =>
    x.family === "IPv4" &&
    !x.internal &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address) &&
    (!process.env.CORTEX_LAN_IP || x.address === process.env.CORTEX_LAN_IP),
)?.address;
if (!address)
  throw Error("Connect the Mac to a trusted private Wi-Fi network first.");
const pin = String(randomInt(10000000, 100000000));
const url = "exp://" + address + ":8081";
const qr = toQR(url);
const size = Math.sqrt(qr.length);
const cells = Array.from(qr, (on, i) =>
  on
    ? '<rect x="' +
      (i % size) +
      '" y="' +
      Math.floor(i / size) +
      '" width="1" height="1"/>'
    : "",
).join("");
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pair your phone · Cortex</title>
<style>body{margin:0;background:#F8F8F6;color:#191B1A;text-align:center;font:17px/1.5 system-ui}main{max-width:430px;margin:2vh auto;padding:24px}h1{font:36px Georgia,serif;letter-spacing:-1px;color:#286455}svg{width:min(310px,90%);background:white;border-radius:16px}strong{font-size:34px;letter-spacing:5px;display:block;color:#286455}small{color:#506763}</style>
<main><h1>Pair with Cortex</h1><p>Connect your phone to the same trusted Wi-Fi as this Mac. Install Expo Go, then scan with the iPhone Camera or Expo Go on Android.</p>
<svg viewBox="-4 -4 ${size + 8} ${size + 8}" shape-rendering="crispEdges" aria-label="Expo Go project">${cells}</svg>
<p>Enter this code on your phone<strong>${pin}</strong></p>
<small>${url}<br>Keep this code private. Local traffic uses HTTP.</small></main>`;
const page = createServer((req, res) => {
  if (
    req.headers.host !== "127.0.0.1:8091" ||
    req.url !== "/" ||
    req.method !== "GET"
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": "text/html; charset=UTF-8",
    "Cache-Control": "no-store",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
  });
  res.end(html);
});
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  page.close();
  for (const child of children)
    if (child.exitCode === null) child.kill("SIGTERM");
  process.exitCode = code;
}
function start(cmd, args, cwd, env) {
  const child = spawn(cmd, args, {
    cwd,
    env: { ...env },
    stdio: ["ignore", "inherit", "inherit"],
  });
  children.push(child);
  child.once("error", (e) => {
    console.error(e.message);
    stop(1);
  });
  child.once("exit", (code) => stop(code ?? 1));
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
page.listen(8091, "127.0.0.1", () => {
  start(
    resolve(root, ".api/bin/python"),
    [
      "-m",
      "uvicorn",
      "backend.main:app",
      "--host",
      address,
      "--port",
      "8010",
      "--no-proxy-headers",
    ],
    root,
    {
      ...process.env,
      CORTEX_PHONE_PIN: pin,
      CORTEX_HOSTS: address,
      SUPABASE_URL: "",
      DATABASE_URL: "",
      ...(live ? { CORTEX_LIVE_PHONE: "1" } : { OPENAI_API_KEY: "" }),
    },
  );
  start(
    resolve(__dirname, "node_modules/.bin/expo"),
    ["start", "--lan", "--go", "--port", "8081"],
    __dirname,
    {
      ...expoEnv,
      EXPO_NO_DOTENV: "1",
      EXPO_PUBLIC_CORTEX_PHONE: address,
      REACT_NATIVE_PACKAGER_HOSTNAME: address,
      CI: "1",
    },
  );
  console.log(
    "Open http://127.0.0.1:8091 on this Mac for the QR and pairing code. Ctrl+C stops phone mode.",
  );
});
