import 'maplibre-gl/dist/maplibre-gl.css';

import { render } from 'preact'

import html from './html.js'

window.pwaInstallPrompt = null
window.pwaAppInstalled = false

window.addEventListener('beforeinstallprompt', (event) => {
  window.pwaInstallPrompt = event
  window.dispatchEvent(new Event('pwa-install-available'))
})

window.addEventListener('appinstalled', () => {
  window.pwaInstallPrompt = null
  window.pwaAppInstalled = true
  window.dispatchEvent(new Event('pwa-installed'))
})

if (typeof trustedTypes === "undefined")
  window.trustedTypes = { createPolicy: (n, rules) => rules };

const scriptAllowList = [
  '/dist/route-worker.js',
  '/dist/service-worker.js',
  '/dist/maplibre-gl-worker.mjs',
];

window.policy = trustedTypes.createPolicy("script-url-policy", {
  createScriptURL(input) {
    if (scriptAllowList.includes(input)) {
      return input; 
    }
    throw new Error(`Script URL not allowed: ${input}`);
  },
});

const waitForServiceWorkerControl = async () => {
  try {
    await navigator.serviceWorker.register(
      window.policy.createScriptURL('/dist/service-worker.js'),
    )
    const isReady = await Promise.race([
      navigator.serviceWorker.ready.then(() => true),
      new Promise((resolve) => window.setTimeout(() => resolve(false), 3000)),
    ])
    if (!isReady) {
      console.warn('Service worker did not activate before app startup.')
      return
    }

    if (navigator.serviceWorker.controller) return
    const isControlled = await Promise.race([
      new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true })
      }),
      new Promise((resolve) => window.setTimeout(() => resolve(false), 1000)),
    ])
    if (!isControlled) {
      console.warn('Service worker did not control the app before startup.')
    }
  } catch (error) {
    console.error('Unable to register or activate service worker:', error)
  }
}

const startApp = async () => {
  if ('serviceWorker' in navigator) {
    await waitForServiceWorkerControl()
  }

  const { default: App } = await import('./app.js')
  render(html`<${App} />`, document.getElementById('app'))
}

void startApp().catch((error) => {
  console.error('Unable to start app:', error)
})