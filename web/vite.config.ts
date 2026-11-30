import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { prepareTrackerAssets } from './scripts/tracker-assets.mjs'

// Content-Security-Policy for the built page. Added at build time only: the dev server needs
// inline scripts and a websocket for hot reload, which this policy would block.
// MediaPipe: self-hosted under <base>/mediapipe/ ('self'); the CDN origins stay allowed for the engine's fallback
// (wasm + loader from cdn.jsdelivr.net, face model from storage.googleapis.com).
function csp(apiUrl: string): Plugin {
  const origin = /^https?:\/\/[^/]+/i.exec(apiUrl)?.[0]
  const api = origin ? ' ' + origin : ''
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
    "worker-src 'self' blob:",
    `connect-src 'self' https://cdn.jsdelivr.net https://storage.googleapis.com${api}`,
    `img-src 'self' blob: data:${api}`,
    "media-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
  return {
    name: 'ghost-lens-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  }
}

// Self-hosted face tracker: copies the wasm and the SHA-256-checked model into public/mediapipe/
// (scripts/tracker-assets.mjs). A build fails if the model cannot be verified; the dev server only warns and the
// engine then falls back to the CDN.
const trackerAssets: Plugin = {
  name: 'ghost-lens-tracker-assets',
  async buildStart() {
    try {
      const r = await prepareTrackerAssets()
      this.info(`tracker assets: wasm ${r.wasmBytes} bytes, model ${r.modelBytes} bytes`)
    } catch (e) {
      if (this.meta.watchMode) this.warn(`tracker assets not prepared, the CDN fallback will be used: ${e}`)
      else throw e
    }
  },
}

// GitHub Pages serves 404.html for unknown paths; a copy of index.html keeps the app (SPA) loading.
const spa404: Plugin = {
  name: 'ghost-lens-404',
  enforce: 'post',
  apply: 'build',
  generateBundle(_options, bundle) {
    const index = bundle['index.html']
    if (index?.type === 'asset') this.emitFile({ type: 'asset', fileName: '404.html', source: index.source })
  },
}

// https://vite.dev/config/
// Static mode (GitHub Pages): leave VITE_API_URL unset. Self-hosting with the server: set VITE_API_URL.
// VITE_BASE sets the base path, e.g. /ghost-lens/ on Pages; local dev and self-hosting use /.
export default defineConfig(({ mode }) => {
  // loadEnv includes VITE_* variables from the shell as well as from .env files.
  const env = loadEnv(mode, '.', 'VITE_')
  return {
    base: env.VITE_BASE || '/',
    plugins: [trackerAssets, react(), csp(env.VITE_API_URL ?? ''), spa404],
  }
})
