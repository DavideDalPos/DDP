<template>
  <main>
    <NewsView :news="news" />
  </main>
</template>

<script setup>
import NewsView from '~/components/News/NewsView.vue';

const route = useRoute()

const news = await queryCollection('news', route.params.year, route.params.slug)
  .path(route.path)
  .first()

// Search results and link previews: the story's own summary
import { shortText } from '~/utils/pageDescriptions.js'
const newsDescription = shortText(news?.meta?.summary || news?.description || '') || undefined
useSeoMeta({
  description: newsDescription,
  ogDescription: newsDescription,
  ogTitle: news?.title
})
</script>