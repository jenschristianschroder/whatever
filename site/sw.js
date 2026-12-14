// Keep this app independent of other Pages projects on the same origin.
// The release workflow replaces the development identifier before testing.
const prefix='whatever:'+self.registration.scope+':'
const legacy='sunset-rush:'+self.registration.scope+':'
const version=prefix+'DEVELOPMENT_BUILD'
const files=['./','./index.html','./tide.webmanifest','./tide/koi-192.png','./tide/koi-512.png',
  './tide/Manrope_400Regular.woff','./tide/Manrope_700Bold.woff','./tide/CormorantGaramond_700Bold.woff',
  './tide/duel.webp','./tide/sea.webp','./tide/dragon.webp','./tide/game.css','./tide/play.mjs',
  './tide/hunt.mjs','./tide/music.mjs','./tide/water.mjs','./tide/creatures.mjs',
  './rush.html','./app.webmanifest','./style.css','./sunset.svg','./icon.svg',
  './arcade-192.png','./arcade-512.png','./fonts/BarlowCondensed_700Bold_Italic.woff',
  './fonts/Montserrat_700Bold.woff','./js/app.mjs','./js/audio.mjs','./js/cars.mjs',
  './js/coast.mjs','./js/game.mjs','./js/paint.mjs','./js/road.mjs','./js/scene.mjs']
const paths=new Set(files.map(path=>new URL(path,self.registration.scope).pathname))

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(version)
    await cache.addAll(files.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()) {
      if((name.startsWith(prefix)||name.startsWith(legacy))&&name!==version) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch',event=>{
  const {request}=event
  const url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==self.location.origin||!paths.has(url.pathname)) return
  event.respondWith((async()=>{
    // Online navigation can pick up new releases immediately. A network failure
    // falls back to the complete set of files from the most recent installation.
    try {
      const response=await fetch(request)
      if(response.ok) return response
    } catch { /* offline */ }
    const cached=await caches.match(request,{ignoreSearch:true,cacheName:version})
    return cached||Response.error()
  })())
})
