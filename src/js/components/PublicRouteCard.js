import html from '../html.js'

import Distance from './icons/Distance.js'
import TwoDirections from './icons/TwoDirections.js'
import Jeepney from './icons/Jeepney.js'
import Tricycle from './icons/Tricycle.js'



const TricycleEntry = ({route_color, selected, fare}) => {
  return html`
    <div class="flex flex-col gap-1 items-end justify-start">
      <${Tricycle} width="40" height="40" backgroundFill="${route_color}" />
      <strong class="mode-name text-right text-(${selected ? '--text-primary' : '--text-secondary'})">Tricycle</strong>
      ${fare.length > 0 ? fare.map(fareEntry => {
        if (fareEntry.mode === 'tricycle') {
          return html`
            <span class="text-sm text-right">₱${fareEntry.amount} ${fareEntry.type}</span>
          `
        }
      }) : ''}
    </div>
  `
}

const JeepneyEntry = ({route_color, selected, fare}) => {
  return html`
    <div class="flex flex-col gap-1 items-end justify-start">
      <${Jeepney} width="40" height="40" backgroundFill="${route_color}" />
      <strong class="mode-name text-right text-(${selected ? '--text-primary' : '--text-secondary'})">Jeepney</strong>
      ${fare.length > 0 ? fare.map(fareEntry => {
        if (fareEntry.mode === 'jeepney') {
          return html`
            <span class="text-sm text-right">₱${fareEntry.amount} ${fareEntry.type}</span>
          `
        }
      }) : ''}
    </div>
  `
}

const PublicRouteCard = ({route, selected, onClick}) => {
  return html`
    <button type="button" aria-pressed=${selected} class="public-route-card-item flex flex-col gap-2 p-4 bg-(--bg-surface) border-[3px] border-(--border-default) rounded-3xl text-(--text-secondary) text-left w-full cursor-pointer" onClick=${onClick}>
      <div class="flex flex-row flex-nowrap gap-2 w-full">
        <div class="basis-2/3 sm:basis-5/6 flex flex-col gap-1 items-start">
          <h3 class="text-lg sm:text-xl xl:text-base text-(${selected ? '--text-primary' : '--text-secondary'}) font-bold font-display text-left inline-block">${route.name}</h3>
          <data value="${route.total_distance}"> 
            <${Distance} classNames="mr-2" width="30" height="30" foregroundFill="var(--text-secondary)" />
            ${route.total_distance} kilometer${route.total_distance !== 1 ? 's' : ''}
          </data>
          <data value="${route.direction}">
            <${TwoDirections} width="30" height="30" foregroundFill="var(--text-secondary)" />
            ${route.direction[0].toUpperCase() + route.direction.slice(1)}
          </data>
          <ol class="list-public-route list-inside mt-4">
            ${route.points.map(point => html`<li>${point}</li>`)}
          </ol>
        </div>
        <div class="basis-1/3 sm:basis-1/6 flex flex-row flex-wrap content-start gap-4 items-start justify-end">
            ${route.mode_of_transport.includes('tricycle') ? html`<${TricycleEntry} route_color=${route.color} selected=${selected} fare=${route.fare} />` : ''}
            ${route.mode_of_transport.includes('jeepney') ? html`<${JeepneyEntry} route_color=${route.color} selected=${selected} fare=${route.fare} />` : ''}
        </div>
      </div>
    </button>
  `
}

export default PublicRouteCard