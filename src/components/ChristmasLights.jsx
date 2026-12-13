import React, { useEffect, useRef, useState } from 'react'

// A string of blinking Christmas lights around its children, shown from Dec 1 through Jan 6 (Texas time);
// the rest of the year the children render unchanged. Lights hold steady for people who turn off motion.
const COLORS = ['#E53935', '#43A047', '#FDD023', '#1E88E5', '#FB8C00', '#D81B60']
const GAP = 12        // space between the text and the wire
const SPACING = 26    // distance between bulbs along the wire

export function inSeason(d = new Date()) {
  const m = d.getMonth(), day = d.getDate()
  return m === 11 || (m === 0 && day <= 6)
}

export default function ChristmasLights({ children, force }) {
  const box = useRef(null)
  const [size, setSize] = useState(null)
  const on = force || inSeason()

  useEffect(() => {
    if (!on || !box.current) return
    const el = box.current
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [on])

  if (!on) return children

  const bulbs = []
  if (size) {
    const W = size.w + 2 * GAP, H = size.h + 2 * GAP
    // walk the rectangle's edges; each bulb hangs outward from the wire
    const edges = [
      { x: 0, y: 0, dx: 1, dy: 0, len: W, rot: 180 },   // top: bulbs point up
      { x: W, y: 0, dx: 0, dy: 1, len: H, rot: 270 },   // right: point right
      { x: W, y: H, dx: -1, dy: 0, len: W, rot: 0 },    // bottom: point down
      { x: 0, y: H, dx: 0, dy: -1, len: H, rot: 90 },   // left: point left
    ]
    let i = 0
    for (const e of edges) {
      const n = Math.max(1, Math.round(e.len / SPACING))
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) * e.len / n
        bulbs.push({ x: e.x + e.dx * t, y: e.y + e.dy * t, rot: e.rot, c: COLORS[i % COLORS.length], i })
        i++
      }
    }
  }

  return (
    <div ref={box} className="xmas-lights" style={{ position: 'relative', display: 'inline-block', margin: GAP + 10 }}>
      <style>{`
        @keyframes xmas-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: .2; } }
        .xmas-bulb { animation: xmas-twinkle 1.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .xmas-bulb { animation: none; } }
      `}</style>
      {size && (
        <svg aria-hidden="true" width={size.w + 2 * GAP + 24} height={size.h + 2 * GAP + 24}
             style={{ position: 'absolute', left: -GAP - 12, top: -GAP - 12, pointerEvents: 'none', overflow: 'visible' }}>
          <g transform="translate(12 12)">
            <rect x="0" y="0" width={size.w + 2 * GAP} height={size.h + 2 * GAP} rx="8"
                  fill="none" stroke="#2E5D32" strokeWidth="2" />
            {bulbs.map(b => (
              <g key={b.i} transform={`translate(${b.x} ${b.y}) rotate(${b.rot})`} style={{ filter: `drop-shadow(0 0 4px ${b.c})` }}>
                <rect x="-2.5" y="-1" width="5" height="5" rx="1" fill="#3a3a3a" />
                <ellipse className="xmas-bulb" cx="0" cy="9" rx="4" ry="6" fill={b.c}
                         style={{ animationDelay: `${(b.i % 4) * 0.4}s` }} />
              </g>
            ))}
          </g>
        </svg>
      )}
      {children}
    </div>
  )
}
