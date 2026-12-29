// app/composables/useSettingsSync.ts
import { useLocale } from 'vuetify'
import { useAppearance } from '@smegg99/s99ab/appearance'
import { useSettingsStore } from '~/stores/settings'

/** Puts the page in the visitor's theme mode and language. Only once mounted, since it has to start as it was generated. */
export function useSettingsSync() {
  const settings = useSettingsStore()
  const appearance = useAppearance()
  const vuetifyLocale = useLocale()
  const { locale, setLocale } = useI18n()

  onMounted(() => {
    watch(() => settings.themeMode, (mode) => {
      appearance.setMode(mode === 'auto' ? 'system' : mode, undefined, 'none')
    }, { immediate: true })

    watch(() => settings.locale, (code) => {
      vuetifyLocale.current.value = code
      if (locale.value !== code) void setLocale(code)
    }, { immediate: true })
  })
}
