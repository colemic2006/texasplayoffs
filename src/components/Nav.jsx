import React from 'react'

const LINKS = [
  { id: 'chapters', label: 'This Season' },
  { id: 'brackets', label: 'Brackets & Sites' },
  { id: 'picks', label: "Coaches' Picks" },
  { id: 'uil-chapter-picks', label: 'UIL Chapter Picks', href: '2026-uil-chapter-picks.html' },
  { id: 'travel', label: 'Travel & Cost' },
  { id: 'coverage', label: 'Maps' },
  { id: 'regulars', label: 'Chapters' },
  { id: 'membership', label: 'Membership' },
  { id: 'scores', label: 'Results' },
  { id: 'teams', label: 'Teams' },
  { id: 'pay', label: 'Officials Pay' },
  { id: 'submit', label: 'Submit Assignment' },
  { id: 'contact', label: 'Contact Us' },
  { id: 'links', label: 'Links' },
]

export default function Nav({ page, setPage, year, setYear, years }) {
  return (
    <nav style={{
      position: 'sticky', top: 0, background: 'var(--ink)', zIndex: 100,
      borderBottom: '1px solid rgba(255,255,255,0.08)'
    }}>
      {/* Page links row */}
      <div className="nav-links" style={{
        display: 'flex', alignItems: 'center', padding: '0 16px',
        overflowX: 'auto', WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'none',
      }}>
        {LINKS.map(({ id, label, href }) => {
          const Tag = href ? 'a' : 'button'
          const props = href ? { href: `${import.meta.env.BASE_URL}${href}`, target: '_blank', rel: 'noopener' } : { onClick: () => setPage(id) }
          return (
          <Tag
            key={id}
            {...props}
            style={{ textDecoration: 'none', display: 'inline-block',
              fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.14em',
              textTransform: 'uppercase', color: page === id ? 'var(--gold)' : 'rgba(245,240,232,0.45)',
              padding: '14px 14px', background: 'none', border: 'none',
              borderBottom: page === id ? '2px solid var(--gold)' : '2px solid transparent',
              transition: 'all 0.15s', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0,
            }}
          >{label}</Tag>
          )
        })}
      </div>

      {/* Year selector row */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: '6px 16px 8px', overflowX: 'auto', WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'none', borderTop: '1px solid rgba(255,255,255,0.06)'
      }}>
        {years.map(y => {
          const inactive = false
          const incomplete = y <= 2011
          const active = year === y
          let title = undefined
          if (inactive) title = 'Coming soon — no data yet'
          else if (incomplete) title = 'Incomplete — not all championship games have chapter assignments'
          return (
            <button
              key={y}
              onClick={() => !inactive && setYear(y)}
              title={title}
              style={{
                fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.1em',
                padding: '5px 10px', borderRadius: 4, border: '1px solid',
                transition: 'all 0.15s', flexShrink: 0, position: 'relative',
                cursor: inactive ? 'not-allowed' : 'pointer',
                opacity: inactive ? 0.35 : 1,
                background: active && !inactive ? 'var(--burnt)' : 'transparent',
                borderColor: active && !inactive ? 'var(--burnt)' : incomplete ? 'rgba(255,200,80,0.3)' : 'rgba(255,255,255,0.15)',
                color: active && !inactive ? '#fff' : 'rgba(245,240,232,0.5)',
              }}
            >
              {y}
              {incomplete && (
                <span style={{
                  position: 'absolute', top: 2, right: 2,
                  width: 4, height: 4, borderRadius: '50%',
                  background: 'rgba(255,200,80,0.7)',
                  display: 'block',
                }} />
              )}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
