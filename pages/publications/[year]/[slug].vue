<template>
  <div>
    <PublicationsView v-if="publication" :publication="publication" />
  </div>
</template>

<script setup>
import PublicationsView from '~/components/Publications/PublicationsView.vue'

const route = useRoute()

const { data: publication } = await useAsyncData(`pub-${route.path}`, () =>
  queryCollection('publications').path(route.path).first()
)

// Search results and link previews: the paper's own abstract
import { shortText } from '~/utils/pageDescriptions.js'
const pubDescription = () =>
  shortText(publication.value?.meta?.abstract || publication.value?.description || '') || undefined
useSeoMeta({
  description: pubDescription,
  ogDescription: pubDescription,
  ogTitle: () => publication.value?.title
})
</script>
