// app/stores/settings.ts
import { defineStore } from 'pinia'
import {
  DEFAULT_THEME_MODE,
  type ThemeMode,
} from '~/types/config'
import { browserLocale, DEFAULT_LOCALE, LOCALE_CODES, type LocaleCode } from '~/types/locale'

interface SettingsState {
  themeMode: ThemeMode
  /** The visitor's own choice, if any. */
  language: LocaleCode | null
}

export const useSettingsStore = defineStore('settings', {
  state: (): SettingsState => ({
    themeMode: DEFAULT_THEME_MODE,
    language: null,
  }),
  getters: {
    locale: (state): LocaleCode => state.language ?? browserLocale(LOCALE_CODES, DEFAULT_LOCALE),
  },
  actions: {
    setThemeMode(mode: ThemeMode) {
      this.themeMode = mode
    },
    setLanguage(code: LocaleCode) {
      this.language = code
    },
  },
  persist: {
    key: 'qr2g.settings',
    pick: ['themeMode', 'language'],
  },
})
