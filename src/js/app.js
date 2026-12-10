import { Map, setWorkerUrl } from 'maplibre-gl';
import PathFinder  from "geojson-path-finder";

import { useEffect, useState, useRef } from 'preact/hooks'

import leganes_road_network_geojson from '../../dist/data/leganes_road_network.json'

import html from './html.js'

import Loading from './views/Loading.js'
import Settings from './views/Settings.js'

import Drawer from './components/Drawer.js'
import RouteWidget from './components/routes/RouteWidget.js'
import ActionButtons from './components/ActionButtons.js'
import LocationCardList from './components/locations/LocationCardList.js'
import RouteCardList from './components/routes/RouteCardList.js'
import RouteHistoryList from './components/routes/RouteHistoryList.js'
import RouteLoading from './components/routes/RouteLoading.js'

import { addMapIcons, addMarkerToMap, removeMarkerFromMap, cancelMapLocationSelection, addRouteLayers, removeRouteLayers, setRouteLayerVisibility } from './utils/MapLibreGL.js';
import { addRouteHistoryEntry, loadRouteHistory, saveRouteHistory } from './utils/RouteHistory.js'
import { getLanguageCode, getTranslation } from './i18n.js';

setWorkerUrl(String(window.policy.createScriptURL('/dist/maplibre-gl-worker.mjs')))

const trackEvent = (eventName, eventData) => {
  if (eventData) {
    window.umami?.track?.(eventName, eventData)
    return
  }
  window.umami?.track?.(eventName)
}

const INSTALL_PROMPT_SEEN_STORAGE_KEY = 'pwa-install-prompt-seen'
const isRunningAsInstalledApp = () => (
  window.pwaAppInstalled ||
  window.matchMedia?.('(display-mode: standalone)').matches ||
  window.navigator.standalone === true
)

const readStoredSetting = (key, fallback) => {
  try {
    return localStorage.getItem(key) || fallback
  } catch (error) {
    console.error(`Unable to read saved ${key} setting:`, error)
    return fallback
  }
}

const INITIAL_LANGUAGE = readStoredSetting('language', 'English')
const INITIAL_THEME = readStoredSetting('theme', 'light') === 'dark' ? 'dark' : 'light'
let CURRENT_MAP_THEME = INITIAL_THEME

const MAP = new Map({
  container: 'map',
  style: INITIAL_THEME === 'dark'
    ? 'assets/osm_custom_dark_bright_commute_leganes.json'
    : 'assets/osm_custom_bright_commute_leganes.json',
});

const PATHFINDER = new PathFinder(leganes_road_network_geojson, { tolerance: 1e-5 });
const PATH_VERTICES = Object.keys(PATHFINDER.graph.vertices)
  .map((vertex) => vertex.split(',').map((coordinate) => parseFloat(coordinate)))
  .filter((coordinates) => coordinates.length === 2 && coordinates.every(Number.isFinite))

const STATIC_LOCATIONS = {}
const STATIC_TERMINALS = {}
const STATIC_BARANGAYS = {}
const BARANGAY_COLORS = {
  'Poblacion': "#5bcf55",
  'Cari Minor': "#445cd0",
  'San Vicente': "#3c8fe7",
  'Guinobatan': "#30bce2",
  'Guihaman': "#e279b7",
  'Buntatala': "#db5ace",
  'Lapayon': "#86e7de",
  'Calaboa': "#9a6ecc",
  'Cagamutan Norte': "#e98651",
  'Cari Mayor': "#72d2aa",
  'Cagamutan Sur': "#e93868",
  'Guintas': "#d7b97d",
  'Camangay': "#caef73",
  'Bigke': "#67de87",
  'M.V. Hechanova': "#cac83d",
  'Napnud': "#c578da",
  'Gua-an': "#7161ca",
  'Nabitasan': "#86ca5f",
}

const PUBLIC_ROUTES = {}
PUBLIC_ROUTES.geojson = null

MAP.on('style.load', () => {
  addMapIcons(MAP)
  hydrateAppMapLayers(MAP)
})

const hydrateAppMapLayers = (map) => {
  if (PUBLIC_ROUTES.geojson) {
    if (!map.getSource('public-routes')) {
      map.addSource('public-routes', {
        type: 'geojson',
        data: PUBLIC_ROUTES.geojson,
      })
    }

    PUBLIC_ROUTES.features.forEach((route) => {
      const routeName = route.properties['route-name']
      const routeLayer = `public-route-${routeName}`
      const labelLayer = `public-route-label-${routeName}`

      if (!map.getLayer(routeLayer)) {
        map.addLayer({
          id: routeLayer,
          type: 'line',
          source: 'public-routes',
          layout: { 'line-join': 'round', 'line-cap': 'round', visibility: 'none' },
          paint: {
            'line-color': route.properties['stroke'],
            'line-width': route.properties['stroke-width'],
            'line-opacity': route.properties['stroke-opacity'],
          },
          filter: ['==', ['get', 'route-name'], routeName],
        })
      }

      if (!map.getLayer(labelLayer)) {
        map.addLayer({
          id: labelLayer,
          type: 'symbol',
          source: 'public-routes',
          layout: {
            'symbol-placement': 'line',
            'text-field': routeName,
            'text-size': 12,
            'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
            'text-anchor': 'top',
            visibility: 'none',
          },
          paint: {
            'text-color': '#1A1D20',
            'text-halo-color': '#ffffff',
            'text-halo-width': 1,
            'text-halo-blur': 1,
          },
          filter: ['==', ['get', 'route-name'], routeName],
        })
      }
    })
  }

  if (STATIC_TERMINALS.geojson) {
    if (!map.getSource('terminals')) {
      map.addSource('terminals', {
        type: 'geojson',
        data: STATIC_TERMINALS.geojson,
      })
    }

    STATIC_TERMINALS.features.forEach((terminal) => {
      const terminalName = terminal.name.trim().toLowerCase().replace(/\s+/g, '-')
      const layerId = `terminal-${terminalName}`

      if (!map.getLayer(layerId)) {
        map.addLayer({
          id: layerId,
          type: 'fill',
          source: 'terminals',
          layout: { visibility: 'none' },
          paint: {
            'fill-color': '#f59e0b',
            'fill-opacity': 0.5,
            'fill-outline-color': '#ffffff',
          },
        })
      }
    })
  }
}

const fetchJson = async (url) => {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Unable to load ${url}: ${response.status} ${response.statusText}`)
  }
  return response.json()
}

const MAP_DATA_READY = new Promise((resolve, reject) => {
  let isSettled = false
  const settle = (callback, value) => {
    if (isSettled) return
    isSettled = true
    MAP.off('error', handleMapError)
    callback(value)
  }
  const handleMapError = (event) => {
    if (MAP.isStyleLoaded()) return
    const error = event.error instanceof Error
      ? event.error
      : new Error('The map style failed to load.')
    console.error('Unable to initialize the map:', error)
    settle(reject, error)
  }

  MAP.on('error', handleMapError)
  MAP.on('load', async () => {
    try {
      const publicRoutesData = await fetchJson('data/leganes_public_routes.json')
      PUBLIC_ROUTES.geojson = publicRoutesData
      PUBLIC_ROUTES.features = publicRoutesData.features.sort((a, b) => a.properties['route-name'].localeCompare(b.properties['route-name'])).filter((feature) => feature.properties['public'] === true)

      const barangaysData = await fetchJson('data/bgysubmuns-municity-603026000.0.01.json')
      STATIC_BARANGAYS.features = barangaysData.features.map((feature) => {
        const barangayName = feature.properties.adm4_en
        const barangayGeometry = feature.geometry
        const barangayFillColor = BARANGAY_COLORS[barangayName] || "#9e9e9e"
        const barangayStrokeColor = "#212121"

        return {
          name: barangayName,
          geometry: barangayGeometry,
          fill: barangayFillColor,
          stroke: barangayStrokeColor
        }
      })

      const terminalsData = await fetchJson('data/leganes_terminals.json')
      STATIC_TERMINALS.geojson = terminalsData
      STATIC_TERMINALS.features = terminalsData.features.map((feature) => {
        const terminalName = feature.properties['terminal-name']
        const terminalGeometry = feature.geometry

        return {
          name: terminalName,
          geometry: terminalGeometry,
        }
      })

      const locationsData = await fetchJson('data/leganes_locations.json')
      STATIC_LOCATIONS.features = locationsData.features.map((feature) => {
        const locationName = feature.properties['location-name']
        const locationCoordinates = feature.geometry.coordinates
        const locationAliases = feature.properties['location-aliases']

        return {
          name: locationName,
          coords: locationCoordinates,
          aliases: locationAliases,
        }
      })

      hydrateAppMapLayers(MAP)
      MAP.once('idle', () => settle(resolve))
    } catch (error) {
      console.error('Unable to load map data:', error)
      settle(reject, error)
    }
  })
})

const AppButtons = ({ drawerMode, language, onSettingsClick, onRoutesClick, onHistoryClick, foregroundFill = 'var(--text-primary)' }) => {
  const t = (key) => getTranslation(language, key)
  return html`
    <section aria-hidden=${drawerMode === 'settings' || drawerMode === 'locations' || drawerMode === 'locations-action' ? true : false} inert=${drawerMode === 'settings' || drawerMode === 'locations' || drawerMode === 'locations-action' ? true : false} id="app-buttons" class="absolute top-30 z-1 right-4 flex flex-col gap-3 w-[35px] bg-transparent xl:top-35 xl:right-3 xl:w-auto xl:flex-row xl:gap-2">
      <h2 class="sr-only">App Buttons</h2>
      <button aria-label=${t('openSettings')} onClick=${onSettingsClick} class="${drawerMode === 'settings' || drawerMode === 'locations' || drawerMode === 'locations-action' ? 'bg-(--bg-subtle)' : 'bg-(--bg-surface)'} border border-(--border-default) p-2 w-full max-w-[35px] max-h-[35px] rounded-full transition-all">
        <svg width="22" xmlns="http://www.w3.org/2000/svg" height="22" id="screenshot-53f07293-9876-8096-8008-ad032f479751" viewBox="-1564.2 -1177.5 30 32" style="-webkit-print-color-adjust::exact" xmlns:xlink="http://www.w3.org/1999/xlink" fill="none" version="1.1">
          <g id="shape-53f07293-9876-8096-8008-ad032f479751" style="fill:#000000" width="22" height="22" rx="0" ry="0">
            <g id="shape-53f07293-9876-8096-8008-ad032f479752" style="display:none">
              <g class="fills" id="fills-53f07293-9876-8096-8008-ad032f479752">
                <rect rx="0" ry="0" x="-1564.8504672897195" y="-1178" transform="matrix(1.000000, 0.000000, 0.000000, 1.000000, 0.000000, 0.000000)" width="24.92211838006233" height="25" fill="none" style="fill:none">
                </rect>
              </g>
            </g>
            <g id="shape-53f07293-9876-8096-8008-ad032f479753">
              <g class="fills" id="fills-53f07293-9876-8096-8008-ad032f479753">
                <path d="M-1539.9283447265625,-1163.816650390625L-1539.9283447265625,-1167.183349609375C-1541.642822265625,-1167.7947998046875,-1542.725830078125,-1167.9666748046875,-1543.27099609375,-1169.2864990234375L-1543.27099609375,-1169.2874755859375C-1543.8182373046875,-1170.6114501953125,-1543.167236328125,-1171.510498046875,-1542.3914794921875,-1173.14892578125L-1544.7642822265625,-1175.5291748046875C-1546.38525390625,-1174.7562255859375,-1547.290771484375,-1174.096923828125,-1548.61376953125,-1174.6468505859375L-1548.61474609375,-1174.6468505859375C-1549.9324951171875,-1175.19482421875,-1550.10498046875,-1176.28857421875,-1550.7113037109375,-1178L-1554.0675048828125,-1178C-1554.671875,-1176.296875,-1554.84521484375,-1175.19580078125,-1556.1640625,-1174.6468505859375L-1556.1650390625,-1174.6468505859375C-1557.4849853515625,-1174.096923828125,-1558.3790283203125,-1174.7490234375,-1560.0145263671875,-1175.5291748046875L-1562.3873291015625,-1173.14892578125C-1561.61376953125,-1171.515625,-1560.9595947265625,-1170.6136474609375,-1561.5078125,-1169.2874755859375C-1562.0550537109375,-1167.9635009765625,-1563.152587890625,-1167.78955078125,-1564.8504638671875,-1167.183349609375L-1564.8504638671875,-1163.816650390625C-1563.15576171875,-1163.21240234375,-1562.0550537109375,-1163.0364990234375,-1561.5078125,-1161.7135009765625C-1560.9573974609375,-1160.378173828125,-1561.626220703125,-1159.457275390625,-1562.3873291015625,-1157.85205078125L-1560.0145263671875,-1155.4708251953125C-1558.3924560546875,-1156.2447509765625,-1557.4871826171875,-1156.903076171875,-1556.1650390625,-1156.3531494140625L-1556.1640625,-1156.3531494140625C-1554.84521484375,-1155.80517578125,-1554.6729736328125,-1154.7083740234375,-1554.0675048828125,-1153L-1550.7113037109375,-1153C-1550.10693359375,-1154.7041015625,-1549.9324951171875,-1155.802001953125,-1548.6065673828125,-1156.3563232421875L-1548.6053466796875,-1156.3563232421875C-1547.2947998046875,-1156.902099609375,-1546.4039306640625,-1156.2509765625,-1544.7652587890625,-1155.4697265625L-1542.392578125,-1157.85107421875C-1543.1650390625,-1159.4791259765625,-1543.8203125,-1160.3853759765625,-1543.27294921875,-1161.7115478515625C-1542.725830078125,-1163.035400390625,-1541.6241455078125,-1163.21142578125,-1539.9283447265625,-1163.816650390625ZM-1552.389404296875,-1161.3333740234375C-1554.6832275390625,-1161.3333740234375,-1556.5430908203125,-1163.198974609375,-1556.5430908203125,-1165.5C-1556.5430908203125,-1167.801025390625,-1554.6832275390625,-1169.6666259765625,-1552.389404296875,-1169.6666259765625C-1550.0955810546875,-1169.6666259765625,-1548.2357177734375,-1167.801025390625,-1548.2357177734375,-1165.5C-1548.2357177734375,-1163.198974609375,-1550.0955810546875,-1161.3333740234375,-1552.389404296875,-1161.3333740234375Z" style="fill:${foregroundFill};fill-opacity:1">
                </path>
              </g>
            </g>
          </g>
        </svg>
      </button>
      <button aria-label=${t('showPublicRoutes')} onClick=${onRoutesClick} class="${drawerMode === 'routes-public' || drawerMode === 'settings' || drawerMode === 'locations' || drawerMode === 'locations-action' ? 'bg-(--bg-subtle)' : 'bg-(--bg-surface)'} border border-(--border-default) p-2 w-full max-w-[35px] max-h-[35px] rounded-full transition-all">
        <svg width="18" xmlns="http://www.w3.org/2000/svg" height="18" id="screenshot-53f07293-9876-8096-8008-ad032f47974c" viewBox="-1565.854 -1132 30 30" style="-webkit-print-color-adjust::exact" xmlns:xlink="http://www.w3.org/1999/xlink" fill="none" version="1.1">
          <g id="shape-53f07293-9876-8096-8008-ad032f47974c" style="fill:#000000" width="18" height="18" rx="0" ry="0">
            <g id="shape-53f07293-9876-8096-8008-ad032f47974d" style="display:none">
              <g class="fills" id="fills-53f07293-9876-8096-8008-ad032f47974d">
                <rect rx="0" ry="0" x="-1563.853582554517" y="-1129" transform="matrix(1.000000, 0.000000, 0.000000, 1.000000, 0.000000, 0.000000)" width="24.92211838006233" height="25" fill="none" style="fill:#333942;fill-opacity:1">
                </rect>
              </g>
            </g>
            <g id="shape-53f07293-9876-8096-8008-ad032f47974e">
              <g class="fills" id="fills-53f07293-9876-8096-8008-ad032f47974e">
                <path d="M-1557.0311279296875,-1115.03125C-1557.41845703125,-1115.03125,-1557.8006591796875,-1115.0999755859375,-1558.166015625,-1115.234375L-1557.7435302734375,-1116.3853759765625C-1557.5140380859375,-1116.301025390625,-1557.2752685546875,-1116.25830078125,-1557.0311279296875,-1116.25830078125C-1556.76123046875,-1116.25830078125,-1556.4974365234375,-1116.3104248046875,-1556.2481689453125,-1116.4124755859375L-1555.7840576171875,-1115.277099609375C-1556.1806640625,-1115.113525390625,-1556.6002197265625,-1115.03125,-1557.0311279296875,-1115.03125ZM-1548.028076171875,-1115.846923828125L-1549.750732421875,-1116.831298828125L-1549.1453857421875,-1117.89794921875L-1547.421630859375,-1116.91357421875L-1548.028076171875,-1115.846923828125ZM-1554.73095703125,-1115.86767578125L-1555.3592529296875,-1116.9208984375L-1553.6573486328125,-1117.9427490234375L-1553.0291748046875,-1116.8896484375L-1554.73095703125,-1115.86767578125ZM-1550.6624755859375,-1117.3343505859375C-1550.9149169921875,-1117.4395751953125,-1551.1817626953125,-1117.4937744140625,-1551.4559326171875,-1117.4937744140625C-1551.6947021484375,-1117.4937744140625,-1551.930419921875,-1117.4520263671875,-1552.15576171875,-1117.3697509765625L-1552.5721435546875,-1118.52392578125C-1552.2130126953125,-1118.6541748046875,-1551.8369140625,-1118.7197265625,-1551.4559326171875,-1118.7208251953125C-1551.0196533203125,-1118.7208251953125,-1550.593994140625,-1118.635498046875,-1550.1920166015625,-1118.466552734375L-1550.6624755859375,-1117.3343505859375ZM-1559.7320556640625,-1117.504150390625C-1560.2877197265625,-1117.504150390625,-1560.73828125,-1117.0531005859375,-1560.73828125,-1116.495849609375C-1560.73828125,-1115.9385986328125,-1560.2877197265625,-1115.4874267578125,-1559.7320556640625,-1115.4874267578125C-1559.176513671875,-1115.4874267578125,-1558.725830078125,-1115.9395751953125,-1558.725830078125,-1116.495849609375C-1558.7269287109375,-1117.0531005859375,-1559.176513671875,-1117.504150390625,-1559.7320556640625,-1117.504150390625ZM-1545.6343994140625,-1124.8333740234375L-1551.392578125,-1129L-1557.150634765625,-1124.8333740234375L-1563.8536376953125,-1129L-1563.8536376953125,-1108.1666259765625L-1557.150634765625,-1104L-1551.392578125,-1108.1666259765625L-1545.6343994140625,-1104L-1538.9315185546875,-1108.1666259765625L-1538.9315185546875,-1129L-1545.6343994140625,-1124.8333740234375ZM-1541.00830078125,-1109.3260498046875L-1545.1619873046875,-1106.7437744140625L-1545.1619873046875,-1111.2916259765625L-1546.2003173828125,-1111.2916259765625L-1546.2003173828125,-1106.9781494140625L-1550.3541259765625,-1109.9833984375L-1550.3541259765625,-1114.4166259765625L-1552.430908203125,-1114.4166259765625L-1552.430908203125,-1109.984375L-1556.584716796875,-1106.9791259765625L-1556.584716796875,-1112.3333740234375L-1557.623046875,-1112.3333740234375L-1557.623046875,-1106.7447509765625L-1561.7767333984375,-1109.3271484375L-1561.7767333984375,-1125.25830078125L-1557.623046875,-1122.676025390625L-1557.623046875,-1119.625L-1556.584716796875,-1119.625L-1556.584716796875,-1122.6739501953125L-1552.430908203125,-1125.68017578125L-1552.430908203125,-1121.7083740234375L-1550.3541259765625,-1121.7083740234375L-1550.3541259765625,-1125.68017578125L-1546.2003173828125,-1122.6739501953125L-1546.2003173828125,-1120.6666259765625L-1545.1619873046875,-1120.6666259765625L-1545.1619873046875,-1122.676025390625L-1541.00830078125,-1125.25830078125L-1541.00830078125,-1109.3260498046875ZM-1542.3873291015625,-1114.4000244140625L-1543.733154296875,-1115.7271728515625L-1542.4111328125,-1117.073974609375L-1543.1463623046875,-1117.8052978515625L-1544.4674072265625,-1116.456298828125L-1545.8109130859375,-1117.78125L-1546.541015625,-1117.0499267578125L-1545.1951904296875,-1115.7208251953125L-1546.51708984375,-1114.370849609375L-1545.7872314453125,-1113.6385498046875L-1544.4610595703125,-1114.9906005859375L-1543.1163330078125,-1113.6624755859375L-1542.3873291015625,-1114.4000244140625Z" style="fill:${foregroundFill};fill-opacity:1">
                </path>
              </g>
            </g>
          </g>
        </svg>
      </button>
      <button aria-label=${t('searchHistory')} onClick=${onHistoryClick} class="${drawerMode === 'routes-history' || drawerMode === 'settings' || drawerMode === 'locations' || drawerMode === 'locations-action'? 'bg-(--bg-subtle)' : 'bg-(--bg-surface)'} border border-(--border-default) p-2 w-full max-w-[35px] max-h-[35px] rounded-full transition-all">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke=${foregroundFill} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      </button>
    </section>
  `
}

const App = () => {
  const publicRoutesVisibleRef = useRef(false)
  const [isLoading, setIsLoading] = useState(true)
  const [mapInitializationError, setMapInitializationError] = useState(false)
  const [mapRuntimeError, setMapRuntimeError] = useState(false)
  const [installPromptEvent, setInstallPromptEvent] = useState(null)
  const [showInstallPrompt, setShowInstallPrompt] = useState(false)
  const [isAppInstalled, setIsAppInstalled] = useState(isRunningAsInstalledApp)
  const hasHandledInstallPromptRef = useRef(false)

  useEffect(() => {
    const handleInstallPromptAvailable = () => {
      const promptEvent = window.pwaInstallPrompt
      if (!promptEvent) return

      setInstallPromptEvent(promptEvent)
      if (isRunningAsInstalledApp()) return

      if (hasHandledInstallPromptRef.current) return
      hasHandledInstallPromptRef.current = true

      try {
        if (localStorage.getItem(INSTALL_PROMPT_SEEN_STORAGE_KEY)) return
        localStorage.setItem(INSTALL_PROMPT_SEEN_STORAGE_KEY, 'true')
        setShowInstallPrompt(true)
      } catch (error) {
        console.error('Unable to remember the PWA install prompt:', error)
        setShowInstallPrompt(true)
      }
    }

    const handleAppInstalled = () => {
      setInstallPromptEvent(null)
      setShowInstallPrompt(false)
      setIsAppInstalled(true)
    }

    window.addEventListener('pwa-install-available', handleInstallPromptAvailable)
    window.addEventListener('pwa-installed', handleAppInstalled)
    if (window.pwaInstallPrompt) handleInstallPromptAvailable()

    return () => {
      window.removeEventListener('pwa-install-available', handleInstallPromptAvailable)
      window.removeEventListener('pwa-installed', handleAppInstalled)
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    MAP_DATA_READY.then(() => {
      if (isMounted) {
        setIsLoading(false)
      }
    }).catch((error) => {
      if (isMounted) {
        console.error('Map initialization failed:', error)
        setMapInitializationError(true)
      }
    })

    return () => {
      isMounted = false
    }
  }, [])

  const installApp = async () => {
    const promptEvent = installPromptEvent
    if (!promptEvent) return

    try {
      await promptEvent.prompt()
      const { outcome } = await promptEvent.userChoice
      if (outcome === 'accepted') setIsAppInstalled(true)
    } catch (error) {
      console.error('Unable to prompt PWA installation:', error)
    } finally {
      window.pwaInstallPrompt = null
      setInstallPromptEvent(null)
      setShowInstallPrompt(false)
    }
  }

  useEffect(() => {
    const handleMapError = (event) => {
      const error = event.error instanceof Error
        ? event.error
        : new Error('Map operation failed.')
      console.error('Map error:', error)
      if (MAP.isStyleLoaded()) return

      if (isLoading) {
        setMapInitializationError(true)
      } else {
        setMapRuntimeError(true)
      }
    }

    MAP.on('error', handleMapError)
    return () => MAP.off('error', handleMapError)
  }, [isLoading])

  // Marker state management
  const [fromMarker, setFromMarker] = useState(null)
  const [toMarker, setToMarker] = useState(null)
  
  // Location state management
  const [deviceLocation, setDeviceLocation] = useState(null)

  const [fromLocation, setFromLocation] = useState('')
  const setFromLocationHandler = (location) => {
    if (typeof location === 'object' && location !== null) {
      if (location.hasOwnProperty('name')) {
        setFromLocation(location)
      } else {
        setFromLocation({ name: `${location.coords[1]}, ${location.coords[0]}`, coords: location.coords })
      }
      return
    }

    setFromLocation(location)
  }
  const [isFromLocationFocused, setIsFromLocationFocused] = useState(false)

  const [toLocation, setToLocation] = useState('')
  const setToLocationHandler = (location) => {
    if (typeof location === 'object' && location !== null) {
      if (location.hasOwnProperty('name')) {
        setToLocation(location)
      } else {
        setToLocation({ name: `${location.coords[1]}, ${location.coords[0]}`, coords: location.coords })
      }
      return
    }

    setToLocation(location)
  }
  const [isToLocationFocused, setIsToLocationFocused] = useState(false)
  
  const [locations, setLocations] = useState([])

  const stopMarkerCentering = useRef(null)
  const pendingMapSelection = useRef(null)

  const cancelPendingMapSelection = () => cancelMapLocationSelection({
    map: MAP,
    pendingLocationSelection: pendingMapSelection,
    stopMarkerCentering,
    setFromMarker,
    setToMarker,
  })

  const cancelLocationSelection = () => {
    cancelPendingMapSelection()
    setIsFromLocationFocused(false)
    setIsToLocationFocused(false)

    if (routeResultsAvailableRef.current) {
      setDrawerToRoutes()
      openDrawer()
      return
    }

    setDrawerToLocations()
    openDrawer()
  }

  const confirmLocation = () => {
    const selection = pendingMapSelection.current
    const coords = {
      'coords':MAP.getCenter().toArray()
    }
    const isFromSelection = selection?.isFromLocation ?? isFromLocationFocused

    if (selection?.previousMarker) {
      removeMarkerFromMap(selection.previousMarker)
    }
    if (selection) {
      pendingMapSelection.current = null
      if (selection.isFromLocation) setFromMarker(selection.marker)
      else setToMarker(selection.marker)
    }

    if (stopMarkerCentering.current) {
      stopMarkerCentering.current()
      stopMarkerCentering.current = null
    }

    if (selection?.isFromLocation ?? isFromLocationFocused) {
      setFromLocationHandler(coords)
    } else {
      setToLocationHandler(coords)
    }

    trackEvent('location_selected', {
      location_role: isFromSelection ? 'origin' : 'destination',
      selection_method: 'map',
    })

    setDrawerToDefault()
    closeDrawer()
  }

  const cancelLocationSelectionAction = cancelLocationSelection

  // Drawer state management
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const openDrawer = () => setIsDrawerOpen(true)
  const closeDrawer = () => {
    if (drawerModeRef.current === 'locations-action') {
      cancelLocationSelection()
      return
    }
    setIsDrawerOpen(false)
  }
  
  const [drawerMode, setDrawerMode] = useState('default') 
  const drawerModeRef = useRef(drawerMode)
  const setDrawerModeAndRef = (mode) => {
    drawerModeRef.current = mode
    setDrawerMode(mode)
  }
  const setDrawerToSettings = () => setDrawerModeAndRef('settings')
  const setDrawerToLocations = () => setDrawerModeAndRef('locations')
  const setDrawerToLocationActions = () => setDrawerModeAndRef('locations-action')
  const setDrawerToRoutes = () => setDrawerModeAndRef('routes')
  const setDrawerToPublicRoutes = () => setDrawerModeAndRef('routes-public')
  const setDrawerToRouteHistory = () => setDrawerModeAndRef('routes-history')
  const setDrawerToDefault = () => setDrawerModeAndRef('default')
  const routeResultsAvailableRef = useRef(false)
  const shouldShowRouteResults = () => (
    !['settings', 'routes-public', 'routes-history', 'locations', 'locations-action'].includes(drawerModeRef.current)
  )

  // Settings state management
  const [savedSettings, setSavedSettings] = useState(() => ({
    language: INITIAL_LANGUAGE,
    theme: INITIAL_THEME,
  }))
  const [draftSettings, setDraftSettings] = useState(savedSettings)

  const updateLanguage = (language) => {
    setDraftSettings((settings) => ({ ...settings, language }))
  }

  const updateTheme = (theme) => {
    setDraftSettings((settings) => ({ ...settings, theme }))
  }

  const saveSettings = () => {
    try {
      localStorage.setItem('language', draftSettings.language)
      localStorage.setItem('theme', draftSettings.theme)
    } catch (error) {
      console.error('Unable to save settings:', error)
      try {
        localStorage.setItem('language', savedSettings.language)
        localStorage.setItem('theme', savedSettings.theme)
      } catch (restoreError) {
        console.error('Unable to restore saved settings:', restoreError)
      }
      setDraftSettings(savedSettings)
      alert(getTranslation(draftSettings.language, 'settingsSaveFailed'))
      return
    }

    if (draftSettings.language !== savedSettings.language) {
      trackEvent('settings_changed', {
        setting: 'language',
        value: draftSettings.language,
      })
    }
    if (draftSettings.theme !== savedSettings.theme) {
      trackEvent('settings_changed', {
        setting: 'theme',
        value: draftSettings.theme,
      })
    }
    setSavedSettings(draftSettings)
    closeDrawer()
  }

  const cancelSettings = () => {
    setDraftSettings(savedSettings)
    closeDrawer()
  }

  const showSettings = () => {
    setPublicRoutesVisibility(false)
    closeDrawer()
    setDraftSettings(savedSettings)
    setDrawerToSettings()
  }
  const hideSettings = () => {
    if (routeResultsAvailableRef.current) {
      setDrawerToRoutes()
      openDrawer()
      return
    }

    setDrawerToDefault()
    closeDrawer()
  }

  const settingsActions = [
    { label: getTranslation(draftSettings.language, 'save'), onClick: saveSettings, variant: 'primary' },
    { label: getTranslation(draftSettings.language, 'cancel'), onClick: cancelSettings, variant: 'secondary' },
  ]

  const locationActions = [
    { label: getTranslation(draftSettings.language, 'confirmLocation'), onClick: confirmLocation, variant: 'primary' },
    { label: getTranslation(draftSettings.language, 'cancelLocationSelection'), onClick: cancelLocationSelectionAction, variant: 'secondary' },
  ]

  // Routes state management
  const [routes, setRoutes] = useState([])
  const [publicRouteCards, setPublicRouteCards] = useState([])
  const [routeHistory, setRouteHistory] = useState(loadRouteHistory)
  const [selectedRouteId, setSelectedRouteId] = useState(null)
  const [isFindingRoutes, setIsFindingRoutes] = useState(false)
  const [routeSearchError, setRouteSearchError] = useState(false)
  const [routeSearchRevision, setRouteSearchRevision] = useState(0)
  const routesRef = useRef([])
  const selectedRouteIdRef = useRef(null)
  const routeWorkerRef = useRef(null)
  const routeRequestIdRef = useRef(0)
  const activeSearchRef = useRef(null)
  const routeHistoryRef = useRef(routeHistory)

  useEffect(() => {
    routeHistoryRef.current = routeHistory
  }, [routeHistory])

  const clearRouteResults = () => {
    routesRef.current = []
    selectedRouteIdRef.current = null
    setRoutes([])
    setSelectedRouteId(null)
  }

  const handleRouteSearchFailure = (error) => {
    console.error('Route search failed:', error)
    if (activeSearchRef.current?.id === routeRequestIdRef.current) {
      trackEvent('route_search_completed', { outcome: 'error' })
    }
    activeSearchRef.current = null
    setRouteSearchError(true)
    setIsFindingRoutes(false)
    clearRouteResults()
    if (shouldShowRouteResults()) {
      setDrawerToRoutes()
      openDrawer()
    }
  }

  const selectRoute = (routeId) => {
    if (!routeId) return
    trackEvent('route_selected')

    routes.forEach((route) => {
      if (!route.layerIds) return

      route.layerIds.forEach((layerId) => {
        if (MAP.getLayer(layerId)) {
          MAP.setLayoutProperty(layerId, 'visibility', route.id === routeId ? 'visible' : 'none')
        }
      })
    })

    setSelectedRouteId(routeId)
    selectedRouteIdRef.current = routeId
  }

  const setPublicRoutesVisibility = (visible) => {
    publicRoutesVisibleRef.current = visible
    const visibility = visible ? 'visible' : 'none'
    const publicRouteFeatures = PUBLIC_ROUTES.features || []
    const terminals = STATIC_TERMINALS.features || []

    publicRouteFeatures.forEach((feature) => {
      const routeName = feature.properties['route-name']
      const routeLayer = `public-route-${routeName}`
      const labelLayer = `public-route-label-${routeName}`

      if (MAP.getLayer(routeLayer)) {
        MAP.setLayoutProperty(routeLayer, 'visibility', visibility)
      }
      if (MAP.getLayer(labelLayer)) {
        MAP.setLayoutProperty(labelLayer, 'visibility', visibility)
      }
    })

    terminals.forEach((terminal) => {
      const terminalName = terminal.name.trim().toLowerCase().replace(/\s+/g, '-')
      const layerId = `terminal-${terminalName}`

      if (MAP.getLayer(layerId)) {
        MAP.setLayoutProperty(layerId, 'visibility', visibility)
      }
    })
  }

  const showPublicRoutes = () => {
    trackEvent('public_routes_opened')
    const routeData = []

    PUBLIC_ROUTES.features.forEach((feature) => {
      const routeName = feature.properties['route-name']
      const isPublic = feature.properties['public']
      const routeColor = feature.properties['stroke']
      const routeTotalDistance = feature.properties['total-distance']
      const routeFare = feature.properties['route-fare']
      const routeDirection = feature.properties['direction'][0].toUpperCase() + feature.properties['direction'].slice(1)
      const routeModeOfTransport = feature.properties['mode-of-transport'].split(',').map(mode => mode.trim())
      const routePoints = feature.properties['route-points'].split(',').map(point => point.trim())

      routeData.push({
        name: routeName,
        public: isPublic,
        total_distance: routeTotalDistance,
        mode_of_transport: routeModeOfTransport,
        points: routePoints,
        direction: routeDirection,
        fare: routeFare,
        color: routeColor
      })
    });

    setPublicRoutesVisibility(true)
    setPublicRouteCards(routeData)
    setDrawerToPublicRoutes()
    openDrawer()
  }

  const hidePublicRoutes = () => {
    setPublicRoutesVisibility(false)
    if (routeResultsAvailableRef.current) {
      setDrawerToRoutes()
      openDrawer()
      return
    }

    setDrawerToDefault()
    closeDrawer()
  }

  const showRouteHistory = () => {
    trackEvent('route_history_opened')
    setPublicRoutesVisibility(false)
    setDrawerToRouteHistory()
    openDrawer()
  }

  const hideRouteHistory = () => {
    if (routeResultsAvailableRef.current) {
      setDrawerToRoutes()
      openDrawer()
      return
    }

    setDrawerToDefault()
    closeDrawer()
  }

  const selectHistoricalSearch = (entry) => {
    const fromCoords = entry.fromLocation?.coords
    const toCoords = entry.toLocation?.coords
    if (
      !Array.isArray(fromCoords) ||
      fromCoords.length !== 2 ||
      !fromCoords.every(Number.isFinite) ||
      !Array.isArray(toCoords) ||
      toCoords.length !== 2 ||
      !toCoords.every(Number.isFinite)
    ) {
      console.error('Unable to restore route search history entry:', entry.id)
      alert('This saved route has invalid locations and could not be restored.')
      return
    }

    trackEvent('route_history_item_selected')
    removeMarkerFromMap(fromMarker)
    removeMarkerFromMap(toMarker)
    setFromMarker(addMarkerToMap(MAP, fromCoords, true))
    setToMarker(addMarkerToMap(MAP, toCoords, false))
    setFromLocationHandler(entry.fromLocation)
    setToLocationHandler(entry.toLocation)
    setIsFromLocationFocused(false)
    setIsToLocationFocused(false)
    MAP.flyTo({ center: fromCoords, zoom: 15, speed: 1.2 })
    setDrawerToRoutes()
    openDrawer()
    setRouteSearchRevision((revision) => revision + 1)
  }

  useEffect(() => {
    let worker
    try {
      worker = new Worker(window.policy.createScriptURL('/dist/route-worker.js'), { type: 'module' })
    } catch (error) {
      routeWorkerRef.current = null
      console.error('Unable to start route worker:', error)
      return
    }
    routeWorkerRef.current = worker

    worker.onmessage = (event) => {
      const response = event.data
      if (!response || !Number.isInteger(response.id)) {
        handleRouteSearchFailure(new Error('Route worker returned an invalid response.'))
        return
      }
      if (response.id !== routeRequestIdRef.current) return
      if (response.error) {
        handleRouteSearchFailure(new Error(response.error))
        return
      }
      if (!Array.isArray(response.routes)) {
        handleRouteSearchFailure(new Error('Route worker returned no route list.'))
        return
      }

      const routeResults = response.routes
      if (routeResults.length === 0) {
        trackEvent('route_search_completed', {
          outcome: 'no_results',
          route_count: 0,
        })
        activeSearchRef.current = null
        setRouteSearchError(false)
        setIsFindingRoutes(false)
        clearRouteResults()
        if (shouldShowRouteResults()) {
          setDrawerToRoutes()
          openDrawer()
        }
        return
      }

      const activeSearch = activeSearchRef.current
      try {
        const nextRoutes = routeResults.map((route) => {
          const mapLayerState = addRouteLayers(MAP, route.id, route.layers)
          return { ...route, ...mapLayerState }
        })
        const firstRoute = nextRoutes[0]

        nextRoutes.forEach((route) => {
          setRouteLayerVisibility(MAP, route.layerIds, route.id === firstRoute.id)
        })

        if (activeSearch?.id === response.id) {
          trackEvent('route_search_completed', {
            outcome: 'found',
            route_count: routeResults.length,
          })
          const historyEntry = {
            id: `${Date.now()}-${response.id}`,
            fromLocation: activeSearch.fromLocation,
            toLocation: activeSearch.toLocation,
            createdAt: new Date().toISOString(),
          }
          const nextHistory = addRouteHistoryEntry(routeHistoryRef.current, historyEntry)
          routeHistoryRef.current = nextHistory
          setRouteHistory(nextHistory)
          saveRouteHistory(nextHistory)
        }

        activeSearchRef.current = null
        setRouteSearchError(false)
        setIsFindingRoutes(false)
        routesRef.current = nextRoutes
        selectedRouteIdRef.current = firstRoute.id
        setRoutes(nextRoutes)
        setSelectedRouteId(firstRoute.id)
        if (shouldShowRouteResults()) {
          setDrawerToRoutes()
          openDrawer()
        }
      } catch (error) {
        try {
          removeRouteLayers(MAP, 'route')
        } catch (cleanupError) {
          console.error('Unable to remove partial route layers:', cleanupError)
        }
        handleRouteSearchFailure(error)
      }
    }

    worker.onerror = (event) => {
      routeWorkerRef.current = null
      if (activeSearchRef.current?.id === routeRequestIdRef.current) {
        handleRouteSearchFailure(new Error(event.message || 'Route worker failed.'))
      } else {
        console.error('Route worker failed:', event.message)
      }
    }

    worker.onmessageerror = () => {
      routeWorkerRef.current = null
      if (activeSearchRef.current?.id === routeRequestIdRef.current) {
        handleRouteSearchFailure(new Error('Unable to read the route worker response.'))
      } else {
        console.error('Unable to read route worker message.')
      }
    }

    return () => {
      worker.terminate()
      routeWorkerRef.current = null
    }
  }, [])

  const findRoute = () => {
    const hasEndpoints = Boolean(fromMarker && toMarker && fromLocation !== '' && toLocation !== '')
    const requestId = routeRequestIdRef.current + 1
    routeRequestIdRef.current = requestId
    activeSearchRef.current = null
    routeResultsAvailableRef.current = hasEndpoints
    setRouteSearchError(false)

    try {
      removeRouteLayers(MAP, 'route')
    } catch (error) {
      clearRouteResults()
      if (hasEndpoints) {
        activeSearchRef.current = {
          id: requestId,
          fromLocation,
          toLocation,
        }
        handleRouteSearchFailure(error)
      } else {
        console.error('Unable to clear previous route layers:', error)
        setIsFindingRoutes(false)
      }
      return
    }
    clearRouteResults()

    if (!hasEndpoints) {
      setIsFindingRoutes(false)
      return
    }

    setIsFindingRoutes(true)
    setDrawerToRoutes()
    openDrawer()

    activeSearchRef.current = {
      id: requestId,
      fromLocation,
      toLocation,
    }

    if (!routeWorkerRef.current) {
      handleRouteSearchFailure(new Error('Route worker is unavailable.'))
      return
    }

    try {
      routeWorkerRef.current.postMessage({
        id: requestId,
        fromLocation,
        toLocation,
      })
    } catch (error) {
      handleRouteSearchFailure(error)
    }
  }

  useEffect(findRoute, [fromLocation, toLocation, routeSearchRevision])

  useEffect(() => {
    routesRef.current = routes
  }, [routes])

  useEffect(() => {
    selectedRouteIdRef.current = selectedRouteId
  }, [selectedRouteId])

  useEffect(() => {
    const theme = draftSettings.theme === 'dark' ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'dark' ? '#121417' : '#F8F9FA',
    )

    const styleUrl = theme === 'dark'
      ? 'assets/osm_custom_dark_bright_commute_leganes.json'
      : 'assets/osm_custom_bright_commute_leganes.json'

    if (CURRENT_MAP_THEME !== theme) {
      const routesToRestore = routesRef.current
        .filter((route) => route.layers)
        .map((route) => ({ id: route.id, layers: route.layers }))
      const selectedRouteToRestore = selectedRouteIdRef.current
      CURRENT_MAP_THEME = theme
      const restoreMapLayers = () => {
        try {
          void addMapIcons(MAP)
          hydrateAppMapLayers(MAP)
          setPublicRoutesVisibility(publicRoutesVisibleRef.current)
          routesToRestore.forEach((route) => {
            const mapLayerState = addRouteLayers(MAP, route.id, route.layers)
            setRouteLayerVisibility(
              MAP,
              mapLayerState.layerIds,
              route.id === selectedRouteToRestore,
            )
          })
        } catch (error) {
          console.error('Unable to restore map layers after theme change:', error)
          setMapRuntimeError(true)
        }
      }

      MAP.once('style.load', restoreMapLayers)
      try {
        MAP.setStyle(styleUrl, { diff: false })
      } catch (error) {
        MAP.off('style.load', restoreMapLayers)
        console.error('Unable to change map style:', error)
        setMapRuntimeError(true)
      }
    }
  }, [draftSettings.theme])

   useEffect(() => {
    const language = draftSettings.language
    document.documentElement.lang = getLanguageCode(language)
  }, [draftSettings.language])

  // Update document title based on drawer mode
  useEffect(() => {
    const t = (key) => getTranslation(draftSettings.language, key)
    if (isFindingRoutes) {
      document.title = `${t('findingRoutes')} - ${t('appName')}`
      return
    }
    switch (drawerMode) {
      case 'settings':
        document.title = `${t('settings')} - ${t('appName')}`
        break
      case 'locations':
        document.title = `${t('chooseLocationTitle')} - ${t('appName')}`
        break
      case 'routes':
        document.title = `${t('chooseRouteTitle')} - ${t('appName')}`
        break
      case 'routes-public':
        document.title = `${t('publicRoutes')} - ${t('appName')}`
        break
      case 'routes-history':
        document.title = `${t('searchHistory')} - ${t('appName')}`
        break
      default:
        document.title = t('appName')
    }
  }, [drawerMode, draftSettings.language, isFindingRoutes])

  // Manage map accessibility based on drawer mode
  useEffect(() => {
    const mapContainer = document.getElementById('map')
    if (!mapContainer) return

    const isSettingsOpen = drawerMode === 'settings'
    mapContainer.toggleAttribute('inert', isSettingsOpen && window.innerWidth <= 1280)

    if (isSettingsOpen && window.innerWidth <= 1280) {
      mapContainer.setAttribute('aria-hidden', 'true')
    } else {
      mapContainer.removeAttribute('aria-hidden')
    }
  }, [drawerMode])

  // Manage input focus styles based on focus state
  useEffect(() => {
    const fromLocationInput = document.getElementById('fromLocationInput')
    const toLocationInput = document.getElementById('toLocationInput')

    if (!fromLocationInput || !toLocationInput) return

    fromLocationInput.classList.remove('focused')
    toLocationInput.classList.remove('focused')

    if (drawerMode === 'default' || drawerMode === 'settings' || drawerMode === 'routes-public' || drawerMode === 'routes-history') return

    if (isFromLocationFocused) {
      fromLocationInput.classList.add('focused')
      return
    }
    toLocationInput.classList.add('focused')
  }, [isFromLocationFocused, drawerMode])

  return html`
    <main class="relative ${drawerMode === 'settings' ? 'z-1 xl:z-0' : ''}">
      <${Loading} isLoading=${isLoading || mapRuntimeError} error=${mapInitializationError || mapRuntimeError} language=${draftSettings.language} theme=${draftSettings.theme}/>
      <h1 class="sr-only">Commute Leganes</h1>
      <${RouteWidget} 
        map=${MAP}
        edges=${PATH_VERTICES}
        language=${draftSettings.language}
        stopMarkerCentering=${stopMarkerCentering}
        pendingMapSelection=${pendingMapSelection}
        fromMarker=${fromMarker} 
        setFromMarker=${setFromMarker}
        toMarker=${toMarker}
        setToMarker=${setToMarker}
        drawerMode=${drawerMode}
        setDrawerToDefault=${setDrawerToDefault}
        setDrawerToLocations=${setDrawerToLocations}
        setDrawerToLocationActions=${setDrawerToLocationActions}
        isDrawerOpen=${isDrawerOpen} 
        openDrawer=${openDrawer} 
        closeDrawer=${closeDrawer}
        allLocations=${STATIC_LOCATIONS.features || []}
        onLocationSelected=${(locationRole, selectionMethod) => trackEvent('location_selected', {
          location_role: locationRole,
          selection_method: selectionMethod,
        })}
        onLocationsSwapped=${() => trackEvent('route_swapped')}
        setLocations=${setLocations}
        fromLocation=${fromLocation}
        setFromLocation=${setFromLocationHandler}
        setIsFromLocationFocused=${setIsFromLocationFocused}
        toLocation=${toLocation} 
        setToLocation=${setToLocationHandler}
        setIsToLocationFocused=${setIsToLocationFocused}
      />
      <${AppButtons} 
        drawerMode=${drawerMode} 
        language=${draftSettings.language}
        onSettingsClick=${showSettings}
        onRoutesClick=${drawerMode === 'routes-public' ? hidePublicRoutes : showPublicRoutes}
        onHistoryClick=${drawerMode === 'routes-history' ? hideRouteHistory : showRouteHistory}
      />
      ${showInstallPrompt && drawerMode === 'default'
        ? html`
          <aside aria-label=${getTranslation(draftSettings.language, 'installApp')} class="fixed bottom-4 left-4 right-4 z-20 rounded-2xl border border-(--border-default) bg-(--bg-surface) p-4 text-(--text-primary) shadow-xl xl:left-auto xl:right-[21%] xl:w-80">
            <h2 class="font-display text-lg font-bold">${getTranslation(draftSettings.language, 'installApp')}</h2>
            <p class="mt-1 text-sm text-(--text-secondary)">${getTranslation(draftSettings.language, 'installAppDescription')}</p>
            <div class="mt-3 flex justify-end gap-2">
              <button type="button" class="rounded-xl border border-(--border-default) px-3 py-2 text-sm font-bold" onClick=${() => setShowInstallPrompt(false)}>
                ${getTranslation(draftSettings.language, 'notNow')}
              </button>
              <button type="button" class="rounded-xl bg-(--brand-primary) px-3 py-2 text-sm font-bold text-(--text-on-brand)" onClick=${installApp}>
                ${getTranslation(draftSettings.language, 'installNow')}
              </button>
            </div>
          </aside>
        `
        : null
      }
      ${drawerMode === 'default'
        ? html`
          <section class="absolute top-30 left-4 z-1 max-w-[calc(95%-64px)] rounded-lg border border-(--border-default) bg-(--bg-surface) px-3 py-1 text-xs text-(--text-primary) xl:top-4 xl:left-[unset] xl:right-[21%]">
            <span class="font-bold text-(--color-blue-${ draftSettings.theme === 'dark' ? '400' : '700'})">Public Beta v0.2.1: </span>
            ${getTranslation(draftSettings.language, 'betaFeedback')}
          </section>
        `
        : null
      }
      <${Settings}
        drawerMode=${drawerMode}
        hideSettings=${hideSettings}
        isDrawerOpen=${isDrawerOpen}
        openDrawer=${openDrawer}
        language=${draftSettings.language}
        theme=${draftSettings.theme}
        isInstallAvailable=${Boolean(installPromptEvent)}
        isAppInstalled=${isAppInstalled}
        onInstallClick=${installApp}
        onLanguageChange=${updateLanguage}
        onThemeChange=${updateTheme}
      />
      <${Drawer} 
        isOpen=${isDrawerOpen} 
        drawerMode=${drawerMode}
        setDrawerToDefault=${setDrawerToDefault}
        closeDrawer=${closeDrawer}
        isLoading=${isFindingRoutes}
        loadingContent=${html`<${RouteLoading} title=${getTranslation(draftSettings.language, 'findingRoutes')} />`}
      >
        ${drawerMode === 'settings' ? html`<${ActionButtons} buttons=${settingsActions} direction="row" />` : null}
        ${drawerMode === 'locations' 
          ? html`<${LocationCardList} 
            map=${MAP}
            language=${draftSettings.language}
            fromMarker=${fromMarker}
            setFromMarker=${setFromMarker}
            toMarker=${toMarker}
            setToMarker=${setToMarker}
            stopMarkerCentering=${stopMarkerCentering}
            pendingMapSelection=${pendingMapSelection}
            locations=${locations} 
            drawerMode=${drawerMode}
            setDrawerToLocationActions=${setDrawerToLocationActions}
            openDrawer=${openDrawer}
            closeDrawer=${closeDrawer} 
            deviceLocation=${deviceLocation}
            setDeviceLocation=${setDeviceLocation}
            onLocationSelected=${(locationRole, selectionMethod) => trackEvent('location_selected', {
              location_role: locationRole,
              selection_method: selectionMethod,
            })}
            isFromLocationFocused=${isFromLocationFocused} 
            setFromLocation=${setFromLocationHandler} 
            isToLocationFocused=${isToLocationFocused} 
            setToLocation=${setToLocationHandler} 
          />` 
          : null}
        ${drawerMode === 'locations-action' 
          ? html`<${ActionButtons} buttons=${locationActions} direction="column" />` 
          : null}
        ${drawerMode === 'routes' || drawerMode === 'routes-public' ? html`
          <${RouteCardList}
            map=${MAP}
            routes=${drawerMode === 'routes-public' ? publicRouteCards : routes}
            selectedRouteId=${selectedRouteId}
            routeSearchError=${routeSearchError}
            onRouteSelect=${selectRoute}
            onPublicRouteSelect=${() => trackEvent('public_route_selected')}
            onFiltersUsed=${(filterType) => trackEvent('route_filters_used', { filter_type: filterType })}
            onFiltersReset=${() => trackEvent('route_filters_reset')}
            language=${draftSettings.language}
          />
        ` : null}
        ${drawerMode === 'routes-history' ? html`<${RouteHistoryList} history=${routeHistory} onSelect=${selectHistoricalSearch} language=${draftSettings.language} />` : null}
      </${Drawer}>
    </main>
  `
}

export default App