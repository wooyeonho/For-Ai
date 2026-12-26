#!/usr/bin/env node
// Runs the built site as it is deployed: the wiki page function has no font files.
// A missing document must be 404 and an existing one must be rendered anew, never served from a frozen copy.
// Usage: npm run build && npm run check:wiki-runtime   (takes about 70 seconds when pages use a 60-second cache)
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = process.env.PORT ?? "4317";
const PAGE = "/ko/wiki/minimum-wage-hourly";
const hook = join(mkdtempSync(join(tmpdir(), "for-ai-")), "no-fonts.cjs");
writeFileSync(hook, `const fs = require("node:fs"); const read = fs.readFileSync;
fs.readFileSync = (p, ...rest) => { if (/assets[\\\\/]fonts/.test(String(p))) throw Object.assign(new Error("ENOENT " + p), { code: "ENOENT" }); return read(p, ...rest); };`);

let log = "";
const server = spawn(process.execPath, ["--require", hook, "node_modules/next/dist/bin/next", "start", "-p", PORT, "-H", "127.0.0.1"]);
for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => { log += chunk; });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const get = (path) => fetch(`http://127.0.0.1:${PORT}${path}`);
const failures = [];
try {
  for (let i = 0; i < 60 && !log.includes("Ready"); i += 1) await wait(500);

  const missing = await get("/ko/wiki/no-such-document");
  if (missing.status !== 404) failures.push(`missing document returned ${missing.status}, expected 404`);

  const cached = (response) => response.headers.get("x-nextjs-cache");
  let page = await get(PAGE);
  if (page.status !== 200) failures.push(`${PAGE} returned ${page.status}`);
  if (cached(page)) {
    // Cached page: past 60 seconds one visitor may see the old copy, the next must get a new one.
    await wait(62_000);
    await get(PAGE);
    await wait(4_000);
    page = await get(PAGE);
    if (cached(page) !== "HIT") failures.push(`${PAGE} did not regenerate: ${cached(page)}`);
  }
  if (/digest|ENOENT/.test(log)) failures.push(`server logged a render error:\n${log.slice(0, 600)}`);
} finally {
  server.kill();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("wiki runtime: missing document is 404, existing document renders without the font files");
