import html from '../../html.js'

import RouteCard from './RouteCard.js'
import PublicRouteCard from '../PublicRouteCard.js'
import { getTranslation } from '../../i18n.js'

const RouteCardList = ({ map, routes, selectedRouteId, onRouteSelect, language = 'English' }) => {
  const focusRoute = (route) => {
    const features = map.getSource('public-routes')._data.geojson.features.sort((a, b) => a.properties['route-name'].localeCompare(b.properties['route-name'])).filter((feature) => feature.properties['public'] === true)

    const allRoutesShown = features.every((feature) => map.getLayoutProperty(`public-route-${feature.properties['route-name']}`, 'visibility') === 'visible')
    if (allRoutesShown) {
      features.forEach((feature) => {
        map.setLayoutProperty(`public-route-${feature.properties['route-name']}`, 'visibility', 'none')
      })
      map.setLayoutProperty(`public-route-${route.name}`, 'visibility', 'visible')
    } else {
        if (map.getLayoutProperty(`public-route-${route.name}`, 'visibility') === 'visible') {
       map.setLayoutProperty(`public-route-${route.name}`, 'visibility', 'none');
      } else {
       map.setLayoutProperty(`public-route-${route.name}`, 'visibility', 'visible');
      }
    }
  }

  const handleRouteClick = (route) => {
    if (route.public) {
      focusRoute(route)
      return
    }

    onRouteSelect(route.id)
  }

  return html`
    <section aria-labelledby="routes-heading" class="pb-8 overflow-x-hidden overflow-y-auto max-h-full h-full">
      <h2 id="routes-heading" class="sr-only">${getTranslation(language, 'chooseRoute')}</h2>
      <form id="routes-form" class="h-full">
        <fieldset class="flex flex-col gap-3 w-full ${routes.length > 0 ? 'justify-start' : 'justify-center'} items-center h-full">
        ${routes.length > 0 ? routes.map((route) => html`<${route.public ? PublicRouteCard : RouteCard} route=${route} selected=${route.id === selectedRouteId} onClick=${() => handleRouteClick(route)} />`) : html`<p class="text-(--color-red-700) font-bold text-xl text-center">No matching routes found. Try choosing a different point on the map.</p>`}
        </fieldset>
      </form>
    </section>
  `
}

export default RouteCardList