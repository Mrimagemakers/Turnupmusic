// Copies the web app (../../app) into www so it is bundled inside the iOS app and opens without a connection.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const src = new URL("../../../app/", import.meta.url), out = new URL("../www/", import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true, filter: p => !p.endsWith("sw.js") });
// The service worker isn't used inside the app; the files are already on the device.
const f = new URL("index.html", out); let html = readFileSync(f, "utf8");
html = html.replace(/navigator\.serviceWorker\.register\([^)]*\)/g, "Promise.resolve()");
writeFileSync(f, html);
console.log("www ready");
