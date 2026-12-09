import 'maplibre-gl/dist/maplibre-gl.css';

import { render } from 'preact'

import App from './app.js'
import html from './html.js'

render(html`<${App} />`, document.getElementById('app'))