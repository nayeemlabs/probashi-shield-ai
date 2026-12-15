import { useEffect } from 'react'

const SITE_ORIGIN = 'https://probashi-shield.equisaas-bd.com'

function setMeta(selector: string, attr: 'name' | 'property', key: string, value: string) {
  let el = document.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', value)
}

/** Update per-route title, meta description, robots, Open Graph, canonical URL, and JSON-LD BreadcrumbList. */
export function usePageSeo(title: string, description: string, path = '/', options?: { noindex?: boolean }) {
  const noindex = options?.noindex === true
  useEffect(() => {
    const fullTitle = `${title} | প্রবাসীশিল্ড এআই (ProbashiShield AI)`
    const canonicalUrl = `${SITE_ORIGIN}${path}`

    document.title = fullTitle
    setMeta('meta[name="description"]', 'name', 'description', description)
    setMeta(
      'meta[name="robots"]',
      'name',
      'robots',
      noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    )
    setMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle)
    setMeta('meta[property="og:description"]', 'property', 'og:description', description)
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl)
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle)
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description)

    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (canonical) canonical.href = canonicalUrl

    const scriptId = 'ps-route-breadcrumb'
    let ld = document.getElementById(scriptId) as HTMLScriptElement | null
    if (!ld) {
      ld = document.createElement('script')
      ld.id = scriptId
      ld.type = 'application/ld+json'
      document.head.appendChild(ld)
    }
    const items = [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
      ...(path !== '/' ? [{ '@type': 'ListItem', position: 2, name: title, item: canonicalUrl }] : []),
    ]
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items,
    })
  }, [title, description, path, noindex])
}
