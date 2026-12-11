export interface HeadMeta {
  title?: string
  description?: string
  canonical?: string
  robots?: string
  ogTitle?: string
  ogDescription?: string
  ogType?: string
  ogImage?: string
  jsonLd?: Record<string, unknown>
}

/** 轻量 head 管理：独立 Title/Description/Canonical/OG/robots/结构化数据。 */
export function useHead(meta: HeadMeta): void {
  if (typeof document === 'undefined') return
  if (meta.title) document.title = meta.title

  const setMeta = (
    selector: string,
    attribute: 'name' | 'property',
    key: string,
    value?: string,
  ) => {
    if (!value) return
    let element = document.head.querySelector<HTMLMetaElement>(selector)
    if (!element) {
      element = document.createElement('meta')
      element.setAttribute(attribute, key)
      document.head.appendChild(element)
    }
    element.content = value
  }

  setMeta('meta[name="description"]', 'name', 'description', meta.description)
  setMeta('meta[name="robots"]', 'name', 'robots', meta.robots)
  setMeta('meta[property="og:type"]', 'property', 'og:type', meta.ogType ?? 'website')
  setMeta('meta[property="og:title"]', 'property', 'og:title', meta.ogTitle ?? meta.title)
  setMeta(
    'meta[property="og:description"]',
    'property',
    'og:description',
    meta.ogDescription ?? meta.description,
  )
  setMeta('meta[property="og:image"]', 'property', 'og:image', meta.ogImage)
  setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary')

  if (meta.canonical) {
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.href = meta.canonical
  }

  if (meta.jsonLd) {
    let script = document.head.querySelector<HTMLScriptElement>('script#structured-data')
    if (!script) {
      script = document.createElement('script')
      script.id = 'structured-data'
      script.type = 'application/ld+json'
      document.head.appendChild(script)
    }
    script.textContent = JSON.stringify(meta.jsonLd)
  }
}
