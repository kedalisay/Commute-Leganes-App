import html from '../html.js'

import BackButton from '../components/BackButton.js'

const GiveFeedback = ({ viewMode, setToSettingsView }) => html`
  <section aria-hidden=${viewMode !== 'give-feedback' ? true : false} inert=${viewMode !== 'give-feedback' ? true : false} class="z-3 absolute top-0 ${ viewMode !== 'give-feedback' ? 'left-[100vw]' : 'left-0'} bg-(--bg-canvas) flex flex-col w-full h-full max-h-dvh overflow-y-auto p-4 transition-all duration-300 ease-in-out xl:fixed xl:right-0 xl:left-auto xl:w-1/5 xl:border-l xl:border-(--border-default) ${viewMode !== 'give-feedback' ? 'xl:translate-x-full' : 'xl:translate-x-0'}">
  <${BackButton} onClick=${setToSettingsView} label="Close feedback form" />  
  <h2 class="mt-15 mb-4 text-lg sm:text-2xl xl:text-xl font-bold font-display">Give Feedback</h2>
    <iframe data-tally-src="https://tally.so/embed/q5Gb8g?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1" loading="lazy" width="100%" height="345" frameborder="0" marginheight="0" marginwidth="0" title="Give Feedback"></iframe>
    <script>var d=document,w="https://tally.so/widgets/embed.js",v=function(){"undefined"!=typeof Tally?Tally.loadEmbeds():d.querySelectorAll("iframe[data-tally-src]:not([src])").forEach((function(e){e.src=e.dataset.tallySrc}))};if("undefined"!=typeof Tally)v();else if(d.querySelector('script[src="'+w+'"]')==null){var s=d.createElement("script");s.src=w,s.onload=v,s.onerror=v,d.body.appendChild(s);}</script>
  </section>
`

export default GiveFeedback
