import html from '../../html.js'
import RouteVisualization from './RouteVisualization.js'

const RouteCard = ({route, selected, onClick}) => {
  const fare = route.fare !== undefined && route.fare !== null
    ? route.fare
    : route.total_fare
  const duration = route.total_duration
  const distance = route.total_distance
  const transfers = route.total_transfers

  return html`
    <button
      type="button"
      class="route-card-item flex flex-col gap-2 p-4 bg-(--bg-surface) border-[3px] border-(--border-default) rounded-3xl w-full text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--brand-primary) ${selected ? 'focused' : ''}" 
      onClick=${onClick}
    >
      <div class="flex flex-row flex-nowrap gap-2 w-full">
        <h3 class="text-lg sm:text-xl font-bold font-display text-(${selected ? '--text-primary' : '--text-secondary'}) text-left basis-1/2 sm:basis-4/6 inline-block xl:text-base xl:basis-3/6">${route.name}</h3>
        <div class="text-sm sm:text-base basis-1/2 sm:basis-2/6 flex flex-col gap-1 items-end justify-center xl:text-sm xl:basis-3/6">
          ${fare !== null && fare !== undefined ? html`<data class="route-card-fare text-right text-(${selected ? '--text-primary' : '--text-secondary'})" value="${fare}"><b>₱${fare}</b></data>` : null}
          ${duration !== null && duration !== undefined
            ? html`<time class="route-card-duration text-right text-(${selected ? '--text-primary' : '--text-secondary'})"><b>${duration} minute${duration !== 1 ? 's' : ''}</b></time>`
            : null}
          ${transfers !== null && transfers !== undefined
            ? html`<data class="text-right text-(--text-secondary)" value="${transfers}">${transfers} transfer${transfers !== 1 ? 's' : ''}</data>`
            : null}
          ${distance !== null && distance !== undefined
            ? html`<data class="text-right text-(--text-secondary)" value="${distance}">${distance} kilometer${Number(distance) !== 1 ? 's' : ''}</data>`
            : null}
        </div>
      </div>
      <${RouteVisualization} route=${route} selected=${selected} />
    </button>
  `
}

export default RouteCard