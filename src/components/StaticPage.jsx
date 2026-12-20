import React, { useRef, useEffect } from 'react'

// Static HTML pages in public/ that open inside the app, under the site's header and menu
export const STATIC_PAGES = {
  'year-in-review': '2026-year-in-review.html',
  'uil-chapter-picks': '2026-uil-chapter-picks.html',
}

// Shows a same-site HTML page in an iframe that grows to fit it (no inner scrollbar).
// Links between these pages switch the app's page instead of loading inside the frame.
export default function StaticPage({ page, setPage, title }) {
  const ref = useRef(null)
  const file = STATIC_PAGES[page]

  useEffect(() => {
    const frame = ref.current
    if (!frame) return
    let ro
    const fit = () => {
      const doc = frame.contentDocument
      if (doc?.documentElement) frame.style.height = doc.documentElement.scrollHeight + 'px'
    }
    const onLoad = () => {
      const doc = frame.contentDocument
      if (!doc) return
      doc.querySelectorAll('[data-standalone]').forEach(el => el.remove())
      doc.addEventListener('click', e => {
        const a = e.target.closest && e.target.closest('a[href]')
        if (!a) return
        const href = a.getAttribute('href')
        const id = Object.keys(STATIC_PAGES).find(k => href === STATIC_PAGES[k] || href.endsWith('/' + STATIC_PAGES[k]))
        if (id) { e.preventDefault(); setPage(id); window.scrollTo(0, 0) }
        else if (!a.target && !href.startsWith('#')) a.target = '_top'
      })
      fit()
      ro = new ResizeObserver(fit)
      ro.observe(doc.documentElement)
    }
    frame.addEventListener('load', onLoad)
    if (frame.contentDocument?.readyState === 'complete' && frame.contentDocument.URL !== 'about:blank') onLoad()
    window.addEventListener('resize', fit)
    return () => { frame.removeEventListener('load', onLoad); window.removeEventListener('resize', fit); ro?.disconnect() }
  }, [file])

  if (!file) return null
  return (
    <iframe ref={ref} key={file} title={title} src={`${import.meta.env.BASE_URL}${file}?v=${__BUILD_TIME__}`}
      scrolling="no"
      style={{ width: '100%', border: 'none', display: 'block', height: 1200, borderRadius: 10, overflow: 'hidden' }} />
  )
}
