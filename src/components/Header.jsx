import React from 'react'
import ChristmasLights from './ChristmasLights'

export default function Header({ yearData, year }) {
  const chapters = yearData?.chapters || []
  const totalGames = chapters.reduce((s, c) => s + (c.total || 0), 0)
  const numChapters = chapters.filter(c => c.total > 0).length

  return (
    <header className="header-root" style={{
      background: 'var(--ink)', color: 'var(--cream)',
      padding: '44px 40px 36px', position: 'relative', overflow: 'hidden'
    }}>
      {/* Decorative gradient bar */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, height: 3,
        background: 'linear-gradient(90deg, var(--burnt) 0%, var(--gold) 50%, var(--burnt) 100%)'
      }} />
      {/* Large bg text */}
      <div style={{
        position: 'absolute', fontFamily: "'Bebas Neue', sans-serif",
        fontSize: 220, color: 'rgba(255,255,255,0.03)',
        right: -20, top: -30, lineHeight: 1, letterSpacing: -4,
        pointerEvents: 'none', userSelect: 'none'
      }}>UIL</div>

      <div className="header-eyebrow" style={{
        fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '0.18em',
        textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 10
      }}>
        Texas High School Football · Officiating Data
      </div>

      <div style={{ display:'flex', alignItems:'center', gap:18, marginBottom:10 }}>
      <img className="header-logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={104} height={96}
           style={{ flexShrink:0, display:'block' }} />
      <ChristmasLights>
      <h1 className="header-title" style={{
        fontFamily: "'Bebas Neue', sans-serif", fontSize: 56, lineHeight: 0.95,
        letterSpacing: 1.5, margin: 0
      }}>
        Texas Playoffs<br />
        <span style={{ color: 'var(--gold)' }}>Chapter Tracker</span>
      </h1>
      </ChristmasLights>
      </div>

      <p className="header-subtitle" style={{
        maxWidth: 560, fontSize: 14, fontWeight: 300,
        color: 'rgba(245,240,232,0.6)', lineHeight: 1.55, marginBottom: 28
      }}>
        Per-chapter game assignments across all 12 UIL classifications — week by week, cumulative, and year over year.
      </p>

      <div className="header-stats" style={{ display: 'flex', gap: 36, flexWrap: 'wrap' }}>
        {[
          { label: 'Active Chapters', value: numChapters || '—' },
          { label: 'Total Playoff Games', value: totalGames || '—' },
          { label: 'Classifications', value: 12 },
          { label: 'Playoff Weeks', value: 6 },
        ].map(({ label, value }) => (
          <div key={label}>
            <div style={{
              fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '0.16em',
              textTransform: 'uppercase', color: 'rgba(245,240,232,0.35)', marginBottom: 3
            }}>{label}</div>
            <div style={{
              fontFamily: "'Bebas Neue', sans-serif", fontSize: 26, letterSpacing: 0.5
            }}>{value}</div>
          </div>
        ))}
      </div>
      {/* Support box: top right on wide screens, under the stats on phones (index.css .header-support) */}
      <div className="header-support">
        <p>
          I built this site and keep it running on my own time and my own dime. If it's been useful to you, chipping in for a coffee
          helps cover the costs of building, maintaining and hosting it. This site will always be 100% free, whether you donate or not.
        </p>
        <a href="https://www.buymeacoffee.com/colemic" target="_blank" rel="noopener noreferrer" className="bmc-button">
          <span aria-hidden="true">☕</span> Buy me a coffee
        </a>
      </div>

    </header>
  )
}
