// app/plugins/umami.client.ts
// Pageviews for Umami. A build without a website id has no tracker in the page, and then this does nothing.
// Clicks on everything with a data-umami-event are reported by the tracker itself.

declare global {
  interface Window {
    umami?: {
      track(pageview: (props: Record<string, unknown>) => Record<string, unknown>): void
      track(event: string, data: Record<string, string>): void
    }
  }
}

export default defineNuxtPlugin(() => {
  const tracker = document.querySelector<HTMLScriptElement>('script[data-website-id]')
  if (!tracker) return

  // The tracker takes Nuxt's own history changes for visits, so the address and
  // the site that the reader came from are passed to it.
  let referrer = document.referrer.startsWith(location.origin) ? '' : document.referrer
  let seen = location.pathname
  function send(url: string) {
    const from = referrer
    const count = () => window.umami?.track(props => ({ ...props, url, referrer: from }))
    if (window.umami) count()
    else tracker!.addEventListener('load', count, { once: true })
    referrer = url
  }

  send(location.pathname + location.search)
  // A new hash is a step or a section of the same page, not another page.
  useRouter().afterEach((to) => {
    if (to.path === seen) return
    seen = to.path
    send(to.fullPath.replace(/#.*$/, ''))
  })
})
