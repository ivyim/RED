import { mountJuicy } from './experiences/juicy/index.js'

const dispose = mountJuicy(document.querySelector('canvas'))
window.addEventListener('pagehide', event => { if (!event.persisted) dispose() }, { once: true })
