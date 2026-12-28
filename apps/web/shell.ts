import { writeFileSync, readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const paths = [
  "/",
  "/fin.svg",
  "/fin-192.png",
  "/fin-512.png",
  "/fin-maskable.png",
  "/apple-touch-icon.png",
  "/lake.webp",
  "/dm-sans.woff2",
  "/manifest.webmanifest",
  ...readdirSync("apps/web/dist/assets").map((f) => "/assets/" + f),
];
const cache =
  "fin-shell-" +
  paths
    .reduce(
      (digest, p) =>
        digest
          .update(p)
          .update(
            readFileSync("apps/web/dist" + (p === "/" ? "/index.html" : p)),
          ),
      createHash("sha256"),
    )
    .digest("hex")
    .slice(0, 16);
writeFileSync(
  "apps/web/dist/sw.js",
  `
const paths=${JSON.stringify(paths)}, name=${JSON.stringify(cache)};
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(paths))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
for(const k of await caches.keys())if(k.startsWith('fin-shell-')&&k!==name)await caches.delete(k)
await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url)
if(e.request.method!=='GET'||u.origin!==self.location.origin||u.search||!paths.includes(u.pathname))return
e.respondWith(caches.open(name).then(async cache=>await cache.match(u.pathname) || fetch(e.request)))
})
`,
);
