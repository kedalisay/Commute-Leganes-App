import html from '../../html.js'

import { useEffect, useRef, useState } from 'preact/hooks'
import RouteCard from './RouteCard.js'
import PublicRouteCard from '../PublicRouteCard.js'
import { getTranslation } from '../../i18n.js'

const ROUTE_MODES = [
  { value: 'tricycle', label: 'tricycle' },
  { value: 'jeepney', label: 'jeepney' },
  { value: 'trike', label: 'trike' },
  { value: 'walk', label: 'walk' },
  { value: 'other', label: 'otherModes' },
]

const ALL_ROUTE_MODES = ROUTE_MODES.map(({ value }) => value)

const getRouteModes = (route) => {
  const modes = String(route.mode || '')
    .split(',')
    .map((mode) => mode.trim().toLowerCase())
    .filter(Boolean)

  return modes.map((mode) => {
    if (mode === 'tricycle') return 'tricycle'
    if (mode === 'jeepney') return 'jeepney'
    if (mode === 'walk') return 'walk'
    if (
      mode.includes('trike') ||
      mode.includes('trisikad') ||
      mode.includes('etrike')
    ) return 'trike'
    return 'other'
  })
}

const isWithinMaximum = (value, maximum) => (
  maximum === '' ||
  (Number.isFinite(Number(value)) && Number(value) <= Number(maximum))
)

const RouteCardList = ({ map, routes, selectedRouteId, routeSearchError = false, onRouteSelect, onPublicRouteSelect, onFiltersUsed, onFiltersReset, language = 'English' }) => {
  const [selectedModes, setSelectedModes] = useState(ALL_ROUTE_MODES)
  const [selectedPublicRouteNames, setSelectedPublicRouteNames] = useState(() => new Set())
  const [maximums, setMaximums] = useState({
    time: '',
    distance: '',
    transfers: '',
    cost: '',
  })
  const maximumsAtFocusRef = useRef({})

  useEffect(() => {
    setSelectedPublicRouteNames(new Set())
  }, [routes])

  const focusRoute = (route) => {
    const routeNames = routes.filter((item) => item.public).map((item) => item.name)
    const missingLayers = routeNames.filter((routeName) => (
      !map.getLayer(`public-route-${routeName}`) ||
      !map.getLayer(`public-route-label-${routeName}`)
    ))

    if (missingLayers.length > 0) {
      console.error('Public route layers are unavailable:', missingLayers)
      return null
    }

    const allRoutesShown = routeNames.every((routeName) => (
      map.getLayoutProperty(`public-route-${routeName}`, 'visibility') === 'visible'
    ))
    const setRouteVisibility = (routeName, visibility) => {
      map.setLayoutProperty(`public-route-${routeName}`, 'visibility', visibility)
      map.setLayoutProperty(`public-route-label-${routeName}`, 'visibility', visibility)
    }

    if (allRoutesShown) {
      routeNames.forEach((routeName) => {
        setRouteVisibility(routeName, 'none')
      })
      setRouteVisibility(route.name, 'visible')
      return { isVisible: true, replaceSelection: true }
    } else {
      const isVisible = map.getLayoutProperty(`public-route-${route.name}`, 'visibility') === 'visible'
      setRouteVisibility(route.name, isVisible ? 'none' : 'visible')
      return { isVisible: !isVisible, replaceSelection: false }
    }
  }

  const handleRouteClick = (route) => {
    if (route.public) {
      const selection = focusRoute(route)
      if (!selection) return

      const { isVisible, replaceSelection } = selection
      if (isVisible) {
        onPublicRouteSelect?.()
      }
      setSelectedPublicRouteNames((currentSelection) => {
        const nextSelection = replaceSelection ? new Set() : new Set(currentSelection)
        if (isVisible) {
          nextSelection.add(route.name)
        } else {
          nextSelection.delete(route.name)
        }
        return nextSelection
      })
      return
    }

    onRouteSelect(route.id)
  }

  const isPublicRouteList = routes.length > 0 && routes.every((route) => route.public)
  const filteredRoutes = isPublicRouteList ? routes : routes.filter((route) => {
    const routeModes = getRouteModes(route)
    const fare = route.fare !== undefined && route.fare !== null
      ? route.fare
      : route.total_fare

    return routeModes.every((mode) => selectedModes.includes(mode))
      && isWithinMaximum(route.total_duration, maximums.time)
      && isWithinMaximum(route.total_distance, maximums.distance)
      && isWithinMaximum(route.total_transfers, maximums.transfers)
      && isWithinMaximum(fare, maximums.cost)
  })

  const updateMaximum = (field, value) => {
    setMaximums((currentMaximums) => ({ ...currentMaximums, [field]: value }))
  }

  const startMaximumEdit = (field, event) => {
    maximumsAtFocusRef.current[field] = event.currentTarget.value
  }

  const finishMaximumEdit = (field, event) => {
    if (maximumsAtFocusRef.current[field] !== event.currentTarget.value) {
      onFiltersUsed?.(`maximum_${field}`)
    }
  }

  const toggleMode = (mode) => {
    onFiltersUsed?.('transport_mode')
    setSelectedModes((currentModes) => (
      currentModes.includes(mode)
        ? currentModes.filter((currentMode) => currentMode !== mode)
        : [...currentModes, mode]
    ))
  }

  const resetFilters = () => {
    onFiltersReset?.()
    setSelectedModes(ALL_ROUTE_MODES)
    setMaximums({ time: '', distance: '', transfers: '', cost: '' })
  }

  return html`
    <section aria-labelledby="routes-heading" class="pb-8 overflow-x-hidden overflow-y-auto max-h-full h-full">
      <h2 id="routes-heading" class="sr-only">${getTranslation(language, 'chooseRoute')}</h2>
      <form id="routes-form" class="h-full text-sm sm:text-base xl:text-sm">
        ${routes.some((route) => !route.public) ? html`
          <details class="mb-4 rounded-xl border border-(--border-default) bg-(--bg-surface) p-3">
            <summary class="cursor-pointer font-semibold">${getTranslation(language, 'filterRoutes')} (${filteredRoutes.length}/${routes.length})</summary>
            <div class="mt-3 flex flex-col gap-3">
              <fieldset>
                <legend class="mb-1 font-semibold">${getTranslation(language, 'modesOfTransport')}</legend>
                <div class="flex flex-wrap gap-x-4 gap-y-2">
                  ${ROUTE_MODES.map(({ value, label }) => html`
                    <label class="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked=${selectedModes.includes(value)}
                        onChange=${() => toggleMode(value)}
                      />
                      ${getTranslation(language, label)}
                    </label>
                  `)}
                </div>
              </fieldset>
              <div class="grid grid-cols-2 gap-3">
                <label class="flex flex-col gap-1">
                  <span>${getTranslation(language, 'maximumTime')}</span>
                  <input type="number" min="0" step="1" placeholder=${getTranslation(language, 'any')} value=${maximums.time} onInput=${(event) => updateMaximum('time', event.currentTarget.value)} onFocus=${(event) => startMaximumEdit('time', event)} onBlur=${(event) => finishMaximumEdit('time', event)} class="rounded border border-(--border-default) bg-(--bg-canvas) px-2 py-1" />
                </label>
                <label class="flex flex-col gap-1">
                  <span>${getTranslation(language, 'maximumDistance')}</span>
                  <input type="number" min="0" step="0.1" placeholder=${getTranslation(language, 'any')} value=${maximums.distance} onInput=${(event) => updateMaximum('distance', event.currentTarget.value)} onFocus=${(event) => startMaximumEdit('distance', event)} onBlur=${(event) => finishMaximumEdit('distance', event)} class="rounded border border-(--border-default) bg-(--bg-canvas) px-2 py-1" />
                </label>
                <label class="flex flex-col gap-1">
                  <span>${getTranslation(language, 'maximumTransfers')}</span>
                  <input type="number" min="0" step="1" placeholder=${getTranslation(language, 'any')} value=${maximums.transfers} onInput=${(event) => updateMaximum('transfers', event.currentTarget.value)} onFocus=${(event) => startMaximumEdit('transfers', event)} onBlur=${(event) => finishMaximumEdit('transfers', event)} class="rounded border border-(--border-default) bg-(--bg-canvas) px-2 py-1" />
                </label>
                <label class="flex flex-col gap-1">
                  <span>${getTranslation(language, 'maximumCost')}</span>
                  <input type="number" min="0" step="1" placeholder=${getTranslation(language, 'any')} value=${maximums.cost} onInput=${(event) => updateMaximum('cost', event.currentTarget.value)} onFocus=${(event) => startMaximumEdit('cost', event)} onBlur=${(event) => finishMaximumEdit('cost', event)} class="rounded border border-(--border-default) bg-(--bg-canvas) px-2 py-1" />
                </label>
              </div>
              <button type="button" onClick=${resetFilters} class="self-start rounded-lg border border-(--border-default) px-3 py-1">
                ${getTranslation(language, 'resetFilters')}
              </button>
            </div>
          </details>
        ` : null}
        <fieldset class="flex flex-col gap-3 w-full ${filteredRoutes.length > 0 ? 'justify-start' : 'justify-center'} items-center h-full">
        ${filteredRoutes.length > 0 ? filteredRoutes.map((route) => html`<${route.public ? PublicRouteCard : RouteCard} route=${route} selected=${route.public ? selectedPublicRouteNames.has(route.name) : route.id === selectedRouteId} onClick=${() => handleRouteClick(route)} />`) : html`<p role=${routeSearchError ? 'alert' : null} class="text-(--color-red-700) font-bold text-xl text-center">${routeSearchError ? getTranslation(language, 'routeSearchFailed') : routes.length > 0 ? getTranslation(language, 'noRoutesMatchFilters') : 'No matching routes found. Try choosing a different point on the map.'}</p>`}
        </fieldset>
      </form>
    </section>
  `
}

export default RouteCardList