// app/types/locale.ts
export type LocaleCode = 'en' | 'pl'

export interface LocaleInfo {
  code: LocaleCode
  name: string
  language: string
  files: string[]
}

export const LOCALE_CODES = ['en', 'pl'] as const satisfies readonly LocaleCode[]

export const DEFAULT_LOCALE: LocaleCode = 'en'

/** The first supported browser language. Self-contained: the document head runs it too (nuxt.config.ts). */
export function browserLocale(codes: readonly LocaleCode[], fallback: LocaleCode): LocaleCode {
  if (typeof navigator === 'undefined') return fallback
  for (const tag of navigator.languages ?? [navigator.language]) {
    const code = codes.find(code => code === tag.toLowerCase().split('-')[0])
    if (code) return code
  }
  return fallback
}
