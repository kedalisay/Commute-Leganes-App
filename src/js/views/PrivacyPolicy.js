import html from '../html.js'

import BackButton from '../components/BackButton.js'

const PrivacyPolicy = ({ viewMode, setToSettingsView }) => html`
  <section aria-hidden=${viewMode !== 'privacy-policy' ? true : false} inert=${viewMode !== 'privacy-policy' ? true : false} class="z-3 absolute top-0 ${ viewMode !== 'privacy-policy' ? 'left-[100vw]' : 'left-0'} bg-(--bg-canvas) flex flex-col w-full h-full max-h-dvh overflow-y-auto p-4 transition-all duration-300 ease-in-out xl:fixed xl:right-0 xl:left-auto xl:w-1/5 xl:border-l xl:border-(--border-default) ${viewMode !== 'privacy-policy' ? 'xl:translate-x-full' : 'xl:translate-x-0'}">
    <${BackButton} onClick=${setToSettingsView} label="Close privacy policy" />
    <div>
      <h2 class="mt-15 mb-4 text-lg sm:text-2xl xl:text-xl font-bold font-display">Privacy Policy</h2>
      <p class="mb-2 text-(--text-secondary) text-xs sm:text-sm xl:text-xs"><strong>Effective Date:</strong> November 18, 2026</p>
      <p class="text-(--text-secondary) text-xs sm:text-sm xl:text-xs"><strong>Last Updated:</strong> November 18, 2026</p>
    </div>

    <div>
      <p class="mt-4 text-sm sm:text-base xl:text-sm">Your privacy matters. <strong>Commute Leganes</strong> is built to provide transit guidance without collecting or storing personal profiles.</p>
      <h3 class="mt-4 mb-2 text-base sm:text-lg xl:text-base font-bold font-display">1. No Personal Data Storage</h3>
      <p class="text-sm sm:text-base xl:text-sm">We do not use a backend database to store personal user accounts, names, or location histories. Preferences such as your chosen language (English, Hiligaynon, or Tagalog) and display theme (Light or Dark mode) are saved locally on your own device's browser storage.</p>

      <h3 class="mt-4 mb-2 text-base sm:text-lg xl:text-base font-bold font-display">2. Web Analytics & Interaction Tracking</h3>
      <p class="text-sm sm:text-base xl:text-sm">To understand app usage and improve navigation workflows, we use privacy-friendly web analytics to track anonymous interaction events such as page views, route search outcomes, and location selection methods. These interaction events do not include location names, search text, or coordinates. This data is aggregated and cannot be used to identify you personally.</p>

      <h3 class="mt-4 text-base sm:text-lg xl:text-base font-bold font-display">3. Feedback Submissions</h3>
      <p class="text-sm sm:text-base xl:text-sm">If you choose to submit a route correction or bug report via our feedback feature, we only receive the message details you explicitly provide so we can review and update our transit data.</p>
    </div>
  </section>
`

export default PrivacyPolicy
