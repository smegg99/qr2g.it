// web/nuxt.config.ts
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { palette } from '@smegg99/s99ab/theme'
import vuetify, { transformAssetUrls } from 'vite-plugin-vuetify'
import svgLoader from 'vite-svg-loader'
import { BRAND } from './app/theme/brand'
import { repaintPage, restoreTheme } from './app/theme/bootstrap'
import { ACCENT_KEY, PAINT_KEY } from './app/theme/visitor'
import { browserLocale, DEFAULT_LOCALE, LOCALE_CODES } from './app/types/locale'

const version = readFileSync(fileURLToPath(new URL('../VERSION', import.meta.url)), 'utf8').trim()
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('VERSION must contain MAJOR.MINOR.PATCH')
const localeFiles = readdirSync(fileURLToPath(new URL('./i18n/generated/en', import.meta.url)))
  .filter(file => file.endsWith('.json')).sort()
const isDev = process.argv.includes('dev')
const siteKey = process.env.NUXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.TURNSTILE_SITE_KEY || (isDev ? '1x00000000000000000000AA' : '')
// Umami's tracker, which the reverse proxy passes on from this address. Without an id there is no tag at all.
// app/plugins/umami.client.ts sends the pageviews.
const umamiId = process.env.NUXT_PUBLIC_UMAMI_WEBSITE_ID
const tracker = umamiId
  ? [{ 'src': '/s.js', 'defer': true, 'data-website-id': umamiId, 'data-auto-pageview': 'false', 'data-performance': 'true' }]
  : []
const grounds = {
  dark: palette({ name: BRAND.palette, dark: true, chroma: BRAND.chroma }).bg,
  light: palette({ name: BRAND.palette, dark: false, chroma: BRAND.chroma }).bg,
}

export default defineNuxtConfig({
  extends: ['@smegg99/s99ab'],
  modules: ['@nuxtjs/i18n', '@pinia/nuxt', 'pinia-plugin-persistedstate/nuxt', '@nuxt/eslint'],
  devtools: { enabled: false },
  app: {
    pageTransition: false,
    head: {
      meta: [
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'qr2g.it' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      script: [{
        innerHTML: `(${restoreTheme.toString()})(${JSON.stringify(grounds)}, ${JSON.stringify({
          settings: 'qr2g.settings', accent: ACCENT_KEY, paint: PAINT_KEY,
        })}, { generated: '${DEFAULT_LOCALE}', browser: (${browserLocale.toString()})(${JSON.stringify(LOCALE_CODES)}, '${DEFAULT_LOCALE}') })`,
        tagPosition: 'head',
      }, {
        innerHTML: `(${repaintPage.toString()})(${JSON.stringify({ accent: ACCENT_KEY, paint: PAINT_KEY })})`,
        tagPosition: 'bodyClose',
      }, ...tracker],
    },
  },
  css: ['~/assets/css/site.css'],
  runtimeConfig: { public: { apiBase: '/api/v1', shortBase: 'https://qr2g.it', turnstileSiteKey: siteKey, version, analytics: Boolean(umamiId) } },
  build: { transpile: ['vuetify', '@smegg99/s99ab', '@material/material-color-utilities'] },
  devServer: { host: '127.0.0.1', port: 5173 },
  features: { inlineStyles: false },
  // Everything a page needs is in its HTML, so there is no payload to fetch.
  experimental: { payloadExtraction: false },
  compatibilityDate: '2026-10-26',
  // Every page as <path>.html, which the server sends for /<path>
  // (api/v1/pages.go). /404 is what it answers a missing link or page with;
  // Nuxt's own fallbacks are empty shells.
  nitro: {
    compressPublicAssets: true,
    prerender: {
      autoSubfolderIndex: false,
      crawlLinks: false,
      failOnError: true,
      routes: ['/', '/docs', '/404'],
      ignore: ['/200.html', '/404.html'],
    },
  },
  vite: {
    plugins: [
      vuetify({ autoImport: true, styles: { configFile: 'assets/css/vuetify.scss' } }),
      svgLoader({ defaultImport: 'component' }),
    ],
    server: { proxy: { '/api': { target: process.env.QR2G_BACKEND_URL || 'http://127.0.0.1:9245', changeOrigin: true } } },
    vue: { template: { transformAssetUrls } },
  },
  // Preserve the shared theme's nested calc() values; cssnano's calc parser rejects them.
  postcss: { plugins: { cssnano: { preset: ['default', { calc: false }] } } },
  eslint: { config: { stylistic: true } },
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'en',
    langDir: 'generated',
    locales: [
      { code: 'en', name: 'English', language: 'en-GB', files: localeFiles.map(file => `en/${file}`) },
      { code: 'pl', name: 'Polski', language: 'pl-PL', files: localeFiles.map(file => `pl/${file}`) },
    ],
    compilation: { strictMessage: false, escapeHtml: false },
    detectBrowserLanguage: false,
    vueI18n: 'i18n.config.ts',
  },
})
