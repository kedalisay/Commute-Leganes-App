const CACHE_NAME = 'commute-leganes-json-v1'
const JSON_ASSETS = [
  './assets/osm_custom_bright_commute_leganes.json',
  './assets/osm_custom_dark_bright_commute_leganes.json',
  './data/bgysubmuns-municity-603026000.0.01.json',
  './data/leganes_locations.json',
  './data/leganes_public_routes.json',
  './data/leganes_road_network.json',
  './data/leganes_terminals.json',
]
const OPENFREEMAP_CACHE_NAME = 'commute-leganes-openfreemap-v1'
const OPENFREEMAP_ORIGIN = 'https://tiles.openfreemap.org'
const MAX_OPENFREEMAP_ENTRIES = 300

const JSON_PATHS = new Set(
  JSON_ASSETS.map((asset) => new URL(asset, self.location.href).pathname),
)

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await cache.addAll(JSON_ASSETS)
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys()
    const activeCacheNames = new Set([CACHE_NAME, OPENFREEMAP_CACHE_NAME])
    await Promise.all(
      cacheNames
        .filter((cacheName) => (
          cacheName.startsWith('commute-leganes-') &&
          !activeCacheNames.has(cacheName)
        ))
        .map((cacheName) => caches.delete(cacheName)),
    )
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const requestUrl = new URL(request.url)
  const isLocalJson = requestUrl.origin === self.location.origin &&
    JSON_PATHS.has(requestUrl.pathname)
  const isOpenFreeMapRequest = requestUrl.origin === OPENFREEMAP_ORIGIN
  if (
    request.method !== 'GET' ||
    (!isLocalJson && !isOpenFreeMapRequest)
  ) return

  event.respondWith((async () => {
    const cacheName = isLocalJson ? CACHE_NAME : OPENFREEMAP_CACHE_NAME
    let cache
    try {
      cache = await caches.open(cacheName)
    } catch (error) {
      console.error('Unable to open asset cache:', cacheName, error)
      return fetch(request)
    }

    try {
      const response = await fetch(request)
      if (response.ok || response.type === 'opaque') {
        try {
          await cache.put(request, response.clone())
          if (isOpenFreeMapRequest) {
            const requests = await cache.keys()
            if (requests.length > MAX_OPENFREEMAP_ENTRIES) {
              await cache.delete(requests[0])
            }
          }
        } catch (error) {
          console.error('Unable to cache asset response:', request.url, error)
        }
      }
      return response
    } catch (error) {
      try {
        const cachedResponse = await cache.match(request, {
          ignoreSearch: isLocalJson,
        })
        if (cachedResponse) return cachedResponse
      } catch (cacheError) {
        console.error('Unable to read asset cache:', request.url, cacheError)
      }
      throw error
    }
  })())
})
