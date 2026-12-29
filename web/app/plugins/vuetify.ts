// app/plugins/vuetify.ts
import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'
import { createVuetify } from 'vuetify'
import { en, pl } from 'vuetify/locale'
import { s99abTheme, themeState } from '@smegg99/s99ab/theme'
import { BRAND, visitorAccent } from '~/theme/brand'
import { PAINT_KEY, visitorSeed } from '~/theme/visitor'

export default defineNuxtPlugin((app) => {
  const saved = useCookie<{ themeMode?: string }>('qr2g.settings').value?.themeMode
  const dark = saved === 'dark' || (saved !== 'light' && import.meta.client && matchMedia('(prefers-color-scheme: dark)').matches)
  // The generated page belongs to no visitor, so it has the palette's own accent.
  const seed = import.meta.client ? visitorSeed() : undefined
  const accent = seed ? visitorAccent(seed) : undefined
  const vuetify = createVuetify({
    ssr: true,
    ...s99abTheme({
      palette: BRAND.palette,
      chroma: BRAND.chroma,
      accent,
      defaultTheme: dark ? 'dark' : 'light',
    }),
    locale: { locale: 'en', fallback: 'en', messages: { en, pl } },
  })
  app.vueApp.use(vuetify)

  if (import.meta.client) {
    const theme = vuetify.theme
    watch(() => [theme.current.value.dark, theme.current.value.colors.background], () => {
      const current = theme.current.value
      document.documentElement.style.colorScheme = current.dark ? 'dark' : 'light'
      document.documentElement.style.backgroundColor = String(current.colors.background)
      // The next first paint is in the visitor's colours, not in those of the repository that is open.
      const painted = themeState().accent
      if (typeof painted !== 'object' || painted.light !== accent?.light) return
      try {
        localStorage.setItem(PAINT_KEY, JSON.stringify({
          seed,
          light: theme.themes.value.light?.colors.background,
          dark: theme.themes.value.dark?.colors.background,
          styles: theme.styles.value,
        }))
      }
      catch {
        // Caching the first paint is optional when storage is blocked.
      }
    }, { immediate: true })
  }
})
