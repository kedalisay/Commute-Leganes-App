import html from '../../html.js'

const LocationCard = ({location, onClick}) => {
  const coordsString = `${location.coords[1]}, ${location.coords[0]}`

  return html`
    <button type="button" class="location-card-item flex flex-col p-4 bg-(--bg-surface) border-[3px] border-(--border-default) text-(--text-primary) w-full cursor-pointer rounded-3xl" onClick=${onClick}>
      <h3 class="text-lg sm:text-xl font-bold font-display text-left basis-1/2 sm:basis-5/6 inline-block xl:text-base">${location.name}</h3>
      <p class="text-sm sm:text-base text-left text-(--text-secondary) xl:text-sm">${coordsString}</p>
    </button>
    <hr class="border border-(--border-default) xl:hidden" />
  `
}

export default LocationCard