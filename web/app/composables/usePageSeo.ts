// app/composables/usePageSeo.ts

/** A page's title and description, for search results and for shared links. */
export function usePageSeo(page: () => { title: string, description: string }) {
  useSeoMeta({
    title: () => page().title,
    ogTitle: () => page().title,
    description: () => page().description,
    ogDescription: () => page().description,
  })
}
