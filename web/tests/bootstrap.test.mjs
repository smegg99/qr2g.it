// web/tests/bootstrap.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { repaintPage, restoreTheme } from '../app/theme/bootstrap.ts'
import { browserLocale } from '../app/types/locale.ts'

const grounds = { light: '#eeeeee', dark: '#111111' }
const keys = { settings: 'qr2g.settings', accent: 'qr2g.accent', paint: 'qr2g.paint' }
const script = `(${restoreTheme.toString()})(${JSON.stringify(grounds)}, ${JSON.stringify(keys)}, `
  + `{ generated: 'en', browser: (${browserLocale.toString()})(['en', 'pl'], 'en') })`

function start({ cookie = '', dark = false, storage = {}, languages = ['en-GB'] } = {}) {
  const documentElement = { style: {}, dataset: {} }
  runInNewContext(script, {
    navigator: { languages },
    document: { cookie, documentElement },
    matchMedia: () => ({ matches: dark }),
    localStorage: { getItem: key => storage[key] ?? null },
  })
  return documentElement
}
const paint = options => start(options).style

test('first paint follows the system until the visitor chooses a theme', () => {
  assert.deepEqual(paint({ dark: true }), { backgroundColor: grounds.dark, colorScheme: 'dark' })
  const cookie = `qr2g.settings=${encodeURIComponent(JSON.stringify({ themeMode: 'light' }))}`
  assert.deepEqual(paint({ dark: true, cookie }), { backgroundColor: grounds.light, colorScheme: 'light' })
})

test('saved paint is used only for its matching visitor seed', () => {
  const saved = { seed: '12345678', light: '#abcdef', dark: '#123456' }
  const storage = { [keys.paint]: JSON.stringify(saved), [keys.accent]: saved.seed }
  assert.equal(paint({ dark: true, storage }).backgroundColor, saved.dark)
  storage[keys.accent] = '87654321'
  assert.equal(paint({ dark: true, storage }).backgroundColor, grounds.dark)
})

test('invalid preferences and paint do not prevent the initial background', () => {
  const cookie = 'qr2g.settings=broken'
  assert.equal(paint({ cookie, dark: true }).backgroundColor, grounds.dark)
  assert.equal(paint({ storage: { [keys.paint]: 'broken' } }).backgroundColor, grounds.light)
})

test('blocked storage still applies the system theme', () => {
  const storage = new Proxy({}, {
    get() {
      throw new Error('blocked')
    },
  })
  assert.deepEqual(paint({ dark: true, storage }), { backgroundColor: grounds.dark, colorScheme: 'dark' })
})

function repaint({ scheme = 'light', storage = {}, starting = 'paint' } = {}) {
  const documentElement = { style: { colorScheme: scheme }, dataset: { starting } }
  const sheet = { textContent: 'generated' }
  const page = { classes: ['v-application', 'v-theme--light'] }
  const classList = { replace: (from, to) => page.classes.splice(page.classes.indexOf(from), 1, to) }
  runInNewContext(`(${repaintPage.toString()})(${JSON.stringify(keys)})`, {
    document: {
      documentElement,
      querySelectorAll: selector => selector === '.v-theme--light' ? [{ classList }] : [],
      getElementById: id => id === 'vuetify-theme-stylesheet' ? sheet : null,
    },
    localStorage: { getItem: key => storage[key] ?? null },
  })
  return { theme: page.classes[1], styles: sheet.textContent, starting: documentElement.dataset.starting }
}

test('the generated page takes the visitor theme and colours before Nuxt starts', () => {
  assert.deepEqual(repaint(), { theme: 'v-theme--light', styles: 'generated', starting: undefined })
  const storage = { [keys.paint]: JSON.stringify({ seed: '12345678', styles: 'saved' }), [keys.accent]: '12345678' }
  assert.deepEqual(repaint({ scheme: 'dark', storage }), { theme: 'v-theme--dark', styles: 'saved', starting: undefined })
  storage[keys.accent] = '87654321'
  assert.deepEqual(repaint({ scheme: 'dark', storage }), { theme: 'v-theme--dark', styles: 'generated', starting: undefined })
  assert.equal(repaint({ storage: { [keys.paint]: 'broken' } }).styles, 'generated')
  assert.equal(repaint({ starting: 'nuxt' }).starting, 'nuxt')
})

test('only a visitor whom the generated page suits sees it before Nuxt starts', () => {
  const held = options => start(options).dataset.starting === 'nuxt'
  const storage = {
    [keys.accent]: '12345678',
    [keys.paint]: JSON.stringify({ seed: '12345678', light: '#abcdef', dark: '#123456', styles: 'saved' }),
  }
  const choice = language => `qr2g.settings=${encodeURIComponent(JSON.stringify({ language }))}`
  assert.equal(held({ storage }), false)
  assert.equal(held(), true)
  assert.equal(held({ storage, languages: ['de', 'pl-PL', 'en'] }), true)
  assert.equal(held({ storage, languages: ['pl'], cookie: choice('en') }), false)
  assert.equal(held({ storage, cookie: choice('pl') }), true)
})
