<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup>
// "Page · EPIC Lab" in the browser tab; the home page gets the full lab title
useHead({
  titleTemplate: (t) => (t ? `${t} · EPIC Lab` : 'EPIC Lab — Davide Dal Pos')
})

// A description for every page (utils/pageDescriptions.js); publication and
// news pages replace it with their own abstract or summary
import { SITE, describePath } from '~/utils/pageDescriptions.js'
const route = useRoute()
useSeoMeta({
  description: () => describePath(route.path),
  ogDescription: () => describePath(route.path),
  ogUrl: () => `${SITE}${route.path}`
})
useHead({ link: [{ rel: 'canonical', href: () => `${SITE}${route.path}` }] })
</script>
