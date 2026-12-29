<!-- app/components/layout/SiteHeader.vue -->
<template>
  <header class="site-header">
    <NuxtLink
      v-if="route.path !== '/'"
      to="/"
      class="header-brand"
      :aria-label="t('header.home')"
    >
      <img
        src="/qr2g.it.svg"
        alt=""
        width="100"
        height="33"
      >
    </NuxtLink>
    <div class="header-keys">
      <nav
        class="header-links"
        :aria-label="t('header.links')"
      >
        <v-btn
          to="/docs"
          icon="mdi-console-line"
          variant="text"
          :aria-label="t('header.docs')"
          :title="t('header.docs')"
        />
        <v-btn
          icon="mdi-email-outline"
          variant="text"
          :aria-label="t('header.contact')"
          :title="t('header.contact')"
          data-umami-event="contact"
          @click="contactOpen = true"
        />
      </nav>
      <span
        class="header-sep"
        aria-hidden="true"
      />
      <v-btn
        variant="text"
        class="header-lang"
        :aria-label="t('header.language')"
        :title="t('header.language')"
        data-umami-event="locale-switch"
        :data-umami-event-to="locale === 'en' ? 'pl' : 'en'"
        @click="cycleLocale"
      >
        {{ locale === 'en' ? 'EN' : 'PL' }}
      </v-btn>
      <v-btn
        :icon="themeIcon"
        variant="text"
        :aria-label="themeLabel"
        :title="themeLabel"
        data-umami-event="theme-toggle"
        @click="cycleTheme"
      />
      <v-btn
        icon="mdi-help-circle-outline"
        variant="text"
        :aria-label="t('header.help')"
        :title="t('header.help')"
        data-umami-event="help"
        @click="helpOpen = true"
      />
      <span
        class="header-sep"
        aria-hidden="true"
      />
      <v-btn
        icon="mdi-github"
        variant="text"
        :href="SITE.repository"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="t('header.repository')"
        :title="t('header.repository')"
        data-umami-event="github"
      />
      <v-btn
        icon="mdi-linkedin"
        variant="text"
        :href="SITE.author"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="LinkedIn"
        title="LinkedIn"
        data-umami-event="linkedin"
      />
      <v-btn
        :icon="AuthorMark"
        variant="text"
        class="header-author"
        :href="SITE.website"
        target="_blank"
        rel="noopener"
        :aria-label="t('header.authorSite')"
        :title="t('header.authorSite')"
        data-umami-event="author"
      />
    </div>
  </header>
  <HelpDialog v-model="helpOpen" />
  <ContactDialog v-model="contactOpen" />
</template>

<script setup lang="ts">
import AuthorMark from '~/assets/smegg99-mark.svg?skipsvgo'
import { SITE } from '~/content/site'
import { useSettingsStore } from '~/stores/settings'
import { DEFAULT_THEME_MODE, THEME_MODES } from '~/types/config'
import { LOCALE_CODES } from '~/types/locale'
import ContactDialog from './ContactDialog.vue'
import HelpDialog from './HelpDialog.vue'

const { t, locale } = useI18n()
const route = useRoute()
const settings = useSettingsStore()
const helpOpen = ref(false)
const contactOpen = ref(false)
// The generated page shows the default until this visitor's choice is known.
const mode = ref(DEFAULT_THEME_MODE)
onMounted(() => watchEffect(() => (mode.value = settings.themeMode)))
const themeIcon = computed(() => ({ auto: 'mdi-theme-light-dark', light: 'mdi-white-balance-sunny', dark: 'mdi-moon-waning-crescent' })[mode.value])
const themeLabel = computed(() => `${t('header.theme')}: ${t(`settings.theme.${mode.value}`)}`)
function cycleTheme() {
  settings.setThemeMode(THEME_MODES[(THEME_MODES.indexOf(settings.themeMode) + 1) % THEME_MODES.length] ?? 'auto')
}
function cycleLocale() {
  settings.setLanguage(LOCALE_CODES[(LOCALE_CODES.indexOf(settings.locale) + 1) % LOCALE_CODES.length] ?? 'en')
}
</script>
