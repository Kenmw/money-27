import { writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const paths = [
  "/",
  "/fin.svg",
  "/manifest.webmanifest",
  ...readdirSync("apps/web/dist/assets").map((f) => "/assets/" + f),
];
const cache =
  "fin-shell-" +
  createHash("sha256").update(paths.join()).digest("hex").slice(0, 16);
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
if(e.request.method!=='GET'||u.origin!==self.location.origin||!paths.includes(u.pathname))return
e.respondWith(fetch(e.request).catch(()=>caches.match(u.pathname)))
})
`,
);
