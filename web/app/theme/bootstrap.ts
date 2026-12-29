// app/theme/bootstrap.ts
interface Grounds {
  light: string
  dark: string
}

interface StorageKeys {
  settings: string
  accent: string
  paint: string
}

interface Locales {
  generated: string
  browser: string
}

// Serialized into the document head so it runs before the page is painted. The
// page is generated in one language and in the palette's own accent, so it stays
// hidden (site.css) until repaintPage or, for a visitor whose colours are not saved
// or who reads another language, Nuxt has put it right.
export function restoreTheme(grounds: Grounds, keys: StorageKeys, locales: Locales) {
  let mode = 'auto'
  let language = locales.browser
  try {
    const prefix = `${keys.settings}=`
    const cookie = document.cookie.split('; ').find(value => value.startsWith(prefix))
    if (cookie) {
      const settings = JSON.parse(decodeURIComponent(cookie.slice(prefix.length)))
      mode = settings.themeMode
      language = settings.language ?? language
    }
  }
  catch {
    // Invalid preferences use the system theme.
  }

  const dark = mode === 'dark' || (mode !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  let colors = grounds
  let painted = false
  try {
    const saved = JSON.parse(localStorage.getItem(keys.paint) || 'null')
    if (saved?.seed === localStorage.getItem(keys.accent)
      && /^#[0-9a-f]{6}$/i.test(saved.light)
      && /^#[0-9a-f]{6}$/i.test(saved.dark)) {
      colors = saved
      painted = Boolean(saved.styles)
    }
  }
  catch {
    // Paint the default background when storage is unavailable.
  }

  document.documentElement.style.backgroundColor = dark ? colors.dark : colors.light
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  document.documentElement.dataset.starting = painted && language === locales.generated ? 'paint' : 'nuxt'
}

// Serialized to the end of the body. The page is generated light and in the
// palette's own accent; this puts it in the visitor's theme before Nuxt starts.
export function repaintPage(keys: Pick<StorageKeys, 'accent' | 'paint'>) {
  if (document.documentElement.style.colorScheme === 'dark') {
    for (const el of document.querySelectorAll('.v-theme--light')) el.classList.replace('v-theme--light', 'v-theme--dark')
  }
  try {
    const saved = JSON.parse(localStorage.getItem(keys.paint) || 'null')
    const sheet = document.getElementById('vuetify-theme-stylesheet')
    if (sheet && saved?.styles && saved.seed === localStorage.getItem(keys.accent)) sheet.textContent = saved.styles
  }
  catch {
    // The generated colours stay until Nuxt starts.
  }
  if (document.documentElement.dataset.starting === 'paint') delete document.documentElement.dataset.starting
}
