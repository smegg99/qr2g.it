<!-- app/app.vue -->
<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
import { SITE } from '~/content/site'

const { locale } = useI18n()
const route = useRoute()
useHead(() => {
  // A missing address has no canonical one.
  const url = route.name === 'path' ? undefined : SITE.origin + route.path
  return {
    htmlAttrs: { lang: locale.value },
    link: url ? [{ rel: 'canonical' as const, href: url }] : [],
    meta: url ? [{ property: 'og:url', content: url }] : [],
  }
})
</script>
