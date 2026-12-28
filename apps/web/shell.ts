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
// Only inspect or restore the public files in this worker's own manifest.
self.addEventListener('message',e=>{
  const port=e.ports[0]
  if(!port||!['fin-check-shell','fin-repair-shell'].includes(e.data))return
  e.waitUntil((async()=>{
    try{
      const cache=await caches.open(name)
      const present=new Set((await cache.keys()).map(r=>r.url))
      const missing=paths.filter(p=>!present.has(new URL(p,self.location.origin).href))
      if(!missing.length) return port.postMessage(true)
      if(e.data==='fin-repair-shell'){
        await cache.addAll(missing)
        return port.postMessage(true)
      }
      port.postMessage(false)
    }catch{port.postMessage(false)}
  })())
})
self.addEventListener('fetch',e=>{
const u=new URL(e.request.url)
if(e.request.method!=='GET'||u.origin!==self.location.origin||u.search||!paths.includes(u.pathname))return
e.respondWith(caches.open(name).then(async cache=>await cache.match(u.pathname) || fetch(e.request)))
})
`,
);
