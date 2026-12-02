import html from '../../html.js'
import { getLanguageCode, getTranslation } from '../../i18n.js'

const getLocationName = (location) => (
  typeof location === 'object' && location !== null
    ? location.name || ''
    : location || ''
)

const RouteHistoryList = ({ history, onSelect, language = 'English' }) => html`
  <section aria-labelledby="route-history-heading" class="pb-8 overflow-x-hidden overflow-y-auto max-h-full h-full">
    <h2 id="route-history-heading" class="sr-only">${getTranslation(language, 'searchHistory')}</h2>
    ${history.length > 0
      ? html`
      <p class="text-(--text-secondary) text-center text-sm mb-4">${getTranslation(language, 'searchHistoryDescription')}</p>
      <ul class="flex flex-col gap-3">
          ${history.map((entry) => html`
            <li>
              <button
                type="button"
                onClick=${() => onSelect(entry)}
                class="route-history-item flex flex-col gap-1 p-4 bg-(--bg-surface) border-[3px] border-(--border-default) rounded-3xl text-(--text-secondary) w-full text-left cursor-pointer"
              >
                <span class="font-bold">${getLocationName(entry.fromLocation)} → ${getLocationName(entry.toLocation)}</span>
                <time class="text-sm">${new Date(entry.createdAt).toLocaleString(getLanguageCode(language))}</time>
              </button>
            </li>
          `)}
        </ul>`
      : html`<div class="flex h-full flex-col items-center justify-center"><p class="text-(--text-primary) text-center font-bold text-xl">${getTranslation(language, 'noSearchHistory')}</p></div>`}
  </section>
`

export default RouteHistoryList
