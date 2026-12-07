import { UilTag, UIL_TIP } from '../uilPick'
import React, { useState, useMemo, useEffect, useRef } from 'react'
import { upcomingCell, UPCOMING, UPCOMING_TIP, currentWeek } from '../upcoming'
import { useCollapse, ShowMore } from '../ShowMore'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell
} from 'recharts'
import { placeName, gameWhen } from '../placeName'
import { ChangeBadge, ChangeDetail } from '../changes'
import { useDctfTeams, DctfLinks } from '../dctf'
import { chapterColor } from '../chapterColors'
import { useSort, SortTh } from '../sortable'

const WEEKS = ['1','2','3','4','5','6']
const RETIRED = new Set(['WACO', 'ETX'])   // codes no longer in use: WACO is WAC; East Texas merged into Tyler
const ROUND_LABELS = { '1':'Week 1', '2':'Week 2', '3':'Week 3', '4':'Week 4', '5':'Week 5', '6':'Week 6' }
const CLASSIFICATIONS = ['1A D1','1A D2','2A D1','2A D2','3A D1','3A D2','4A D1','4A D2','5A D1','5A D2','6A D1','6A D2']

// Classifications that do not play in a given week (bye)
const BYE_CLASSIFICATIONS = { '5': ['1A D1', '1A D2'] }

const CHAPTER_NAMES = {
  ABI:'Abilene', AMA:'Amarillo', AUS:'Austin', BEA:'Beaumont', COM:'Commerce',
  CSC:'College Station', CTX:'Central Texas', DAL:'Dallas', ELP:'El Paso',
  ETX:'East Texas', FTW:'Fort Worth', HOU:'Houston', NTX:'North Texas',
  PBC:'Permian Basin', PVC:'Pecan Valley', RGV:'Rio Grande Valley', SAT:'San Antonio',
  SAN:'San Angelo', SFA:'Stephen F. Austin', SPC:'South Plains', STX:'South Texas',
  TYL:'Tyler', WAC:'Waco', WACO:'Waco',
}

const COLORS = ['var(--burnt)','var(--gold)','var(--steel)','var(--sage)','var(--grape)','var(--mid)']

function SectionLabel({ children }) {
  return (
    <div style={{
      fontFamily:'var(--mono)', fontSize:10, letterSpacing:'0.18em',
      textTransform:'uppercase', color:'var(--mid)', marginBottom:6
    }}>{children}</div>
  )
}

function SectionTitle({ accent, children, numbered = true }) {
  return (
    <div className={numbered ? 'card-title' : undefined} style={{
      fontFamily:"'Bebas Neue', sans-serif", fontSize:30, letterSpacing:0.5,
      color:'var(--ink)', marginBottom:20, paddingBottom:12,
      borderBottom:'1px solid var(--border)',
      display:'flex', alignItems:'center', gap:12
    }}>
      <div style={{ width:4, height:28, borderRadius:2, background: accent, flexShrink:0 }} />
      {children}
    </div>
  )
}

const ROUND_SHORT = { 1:'Bi-District', 2:'Area', 3:'Regionals', 4:'Quarterfinals', 5:'Semifinals', 6:'Finals' }
// games in each playoff week (week 5 has no 1A games: 1A plays its final in week 6)
function RoundCounts({ games }) {
  const weeks = [1, 2, 3, 4, 5, 6].map(w => [w, games.filter(g => g.week === w).length]).filter(([, n]) => n)
  if (!weeks.length) return '—'
  return (
    <div style={{ fontFamily:'var(--mono)', fontSize:11, lineHeight:1.55, color:'var(--ink)' }}>
      {weeks.map(([w, n]) => (
        <div key={w} style={{ display:'flex', justifyContent:'space-between', gap:8 }}>
          <span style={{ color:'var(--mid)' }}>Wk {w} · {ROUND_SHORT[w]}</span><strong>{n}</strong>
        </div>
      ))}
    </div>
  )
}

// Diverging heat: green above the chapter's historical average, red below, neutral near it.
// Strength follows the ratio on a log scale, full at about 2x (or half) the average.
function heat(val, avg) {
  if (avg == null) return null
  const t = Math.max(-1, Math.min(1, Math.log2((val + 0.5) / (avg + 0.5)) / 1.1))
  if (Math.abs(t) < 0.09) return { bg: 'rgba(15,13,11,0.04)', strong: false, t, neutral: true }
  const a = 0.12 + 0.6 * Math.abs(t)
  return { bg: t > 0 ? `rgba(34,139,76,${a.toFixed(2)})` : `rgba(206,46,46,${a.toFixed(2)})`, strong: a > 0.5, t }
}
// a small arrow so above/below doesn't rest on red vs. green alone
const arrow = h => h && !h.neutral ? <span aria-hidden="true" style={{ fontSize:'0.7em', marginLeft:2, verticalAlign:'0.1em' }}>{h.t > 0 ? '▲' : '▼'}</span> : null
const pctOff = (v, a) => a > 0 ? `${v >= a ? '+' : ''}${Math.round(100 * (v - a) / a)}%` : (v > 0 ? 'new' : 'even')

export default function ChapterDashboard({ data, year, allData = {}, years = [], loadAllYears }) {
  const [sortBy, setSortBy] = useState('total')
  const [selectedWeek, setSelectedWeek] = useState('all')
  const [selectedChapter, setSelectedChapter] = useState(null)
  // bring the chapter's games into view when a bar or row is clicked
  const detailRef = useRef(null)
  useEffect(() => {
    if (selectedChapter && detailRef.current) detailRef.current.scrollIntoView({ behavior:'smooth', block:'start' })
  }, [selectedChapter])
  const [detailWeek, setDetailWeek] = useState('all')
  const [detailClass, setDetailClass] = useState('all')

  // a different chapter starts with all of its games showing
  useEffect(() => { setDetailWeek('all'); setDetailClass('all') }, [selectedChapter, year])
  const [filterClass, setFilterClass] = useState('all')
  const [tableClass, setTableClass] = useState('all')
  const more = useCollapse()
  const sMain = useSort(), sWeek = useSort()

  // every current chapter, including those with no games yet (East Texas was folded into Tyler), so all of them show on the chart and table
  const chapters = useMemo(() => {
    const have = data?.chapters || []
    const codes = new Set(have.map(c => c.code === 'WACO' ? 'WAC' : c.code))
    const missing = Object.entries(CHAPTER_NAMES)
      .filter(([code]) => !RETIRED.has(code) && !codes.has(code))
      .map(([code, name]) => ({ code, name, total: 0, weeks: {} }))
    return [...have, ...missing]
  }, [data])

  // each chapter's average season in the other finished seasons, for the table's Hist. Avg column
  useEffect(() => { if (loadAllYears) loadAllYears() }, [])
  // weeks with games so far in a season still being played (all six once it's over)
  const inProgress = data?.season?.status === 'in_progress'
  const playedThrough = inProgress
    ? (currentWeek(data?.games || []) || 0)   // the round being played now (the 1A finals, set early, don't count)
    : 6
  const future = w => inProgress && Number(w) > playedThrough   // a round not played yet
  const histAvg = useMemo(() => {
    const per = {}
    const n = (ch, w) => tableClass === 'all' ? (ch.weeks?.[w]?.total || 0) : (ch.weeks?.[w]?.classifications?.[tableClass] || 0)
    for (const y of years) {
      const d = allData[y]
      if (y === year || !d || d.season?.status === 'in_progress') continue
      for (const ch of d.chapters || []) {
        if (!(ch.total > 0)) continue      // seasons the chapter worked games in
        const code = ch.code === 'WACO' ? 'WAC' : ch.code
        const row = (per[code] = per[code] || { seasons: 0, weeks: {}, thru: 0 })
        row.seasons++
        for (const w of WEEKS) row.weeks[w] = (row.weeks[w] || 0) + n(ch, w)
        row.thru += WEEKS.filter(w => Number(w) <= playedThrough).reduce((s, w) => s + n(ch, w), 0)
      }
    }
    return Object.fromEntries(Object.entries(per).map(([c, r]) => [c, {
      seasons: r.seasons, avg: r.thru / r.seasons,
      weeks: Object.fromEntries(WEEKS.map(w => [w, r.weeks[w] / r.seasons])),
    }]))
  }, [allData, years, year, tableClass, playedThrough])

  // heatmap: how complete each week's assignments are; a week is shaded only once nearly all games have a chapter
  const weekCover = useMemo(() => Object.fromEntries(WEEKS.map(w => {
    const gs = (data?.games || []).filter(g => g.week === Number(w) && (tableClass === 'all' || g.classification === tableClass))
    return [w, { n: gs.length, in: gs.filter(g => g.chapter).length }]
  })), [data, tableClass])
  const shadeWeek = w => Number(w) <= playedThrough && (!inProgress || (weekCover[w].n > 0 && weekCover[w].in / weekCover[w].n >= 0.9))

  const sorted = useMemo(() => {
    return [...chapters].sort((a, b) => {
      if (sortBy === 'total') return (b.total || 0) - (a.total || 0)
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'code') return a.code.localeCompare(b.code)
      // sort by week
      const aW = a.weeks?.[sortBy]?.total || 0
      const bW = b.weeks?.[sortBy]?.total || 0
      return bW - aW
    })
  }, [chapters, sortBy])

  const totalGames = chapters.reduce((s, c) => s + (c.total || 0), 0)

  // Bar chart data: games per chapter for selected week (or total)
  const barData = useMemo(() => {
    return sorted.map(c => {
      let val
      if (selectedWeek === 'all') {
        val = filterClass === 'all'
          ? (c.total || 0)
          : WEEKS.reduce((s, w) => s + (c.weeks?.[w]?.classifications?.[filterClass] || 0), 0)
      } else {
        val = filterClass === 'all'
          ? (c.weeks?.[selectedWeek]?.total || 0)
          : (c.weeks?.[selectedWeek]?.classifications?.[filterClass] || 0)
      }
      return { code: c.code, value: val }
    })
  }, [sorted, selectedWeek, filterClass])

  const filteredTotal = useMemo(() => {
    return chapters.reduce((s, c) => {
      if (selectedWeek === 'all') {
        return s + (filterClass === 'all'
          ? (c.total || 0)
          : WEEKS.reduce((ss, w) => ss + (c.weeks?.[w]?.classifications?.[filterClass] || 0), 0))
      } else {
        return s + (filterClass === 'all'
          ? (c.weeks?.[selectedWeek]?.total || 0)
          : (c.weeks?.[selectedWeek]?.classifications?.[filterClass] || 0))
      }
    }, 0)
  }, [chapters, selectedWeek, filterClass])

  // a season still being played: how many of the games in view have a chapter yet
  const scheduled = useMemo(() => {
    if (data?.season?.status !== 'in_progress') return null
    return (data.games || []).filter(g =>
      (selectedWeek === 'all' || String(g.week) === selectedWeek) &&
      (filterClass === 'all' || g.classification === filterClass)).length
  }, [data, selectedWeek, filterClass])
  const pctDone = scheduled ? Math.round(100 * filteredTotal / scheduled) : 0

  const selectedChapterData = selectedChapter
    ? chapters.find(c => c.code === selectedChapter)
    : null

  return (
    <div>
      {/* ── SUMMARY CARDS ── */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:12, marginBottom:40 }}>
        {[
          { label:'Total Playoff Games', value: totalGames, color:'var(--burnt)' },
          { label:'Active Chapters', value: chapters.filter(c=>c.total>0).length, color:'var(--gold)' },
          { label:'Games by Round', value: <RoundCounts games={data?.games || []} />, color:'var(--steel)' },
          { label:`Most Games${sorted[0]?.code ? ` · ${sorted[0].code}` : ''}`, value: sorted[0]?.total || '—', color:'var(--sage)' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{
            background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10,
            padding:'16px 18px', position:'relative', overflow:'hidden'
          }}>
            <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:color }} />
            <div style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.14em', textTransform:'uppercase', color:'var(--mid)', marginBottom:6 }}>{label}</div>
            <div style={{ fontFamily:"'Bebas Neue', sans-serif", fontSize:28, color:'var(--ink)' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* ── FULL DATA TABLE ── */}
      <div style={{ marginBottom:48 }}>
        <SectionLabel>Full Data</SectionLabel>
        <SectionTitle accent="var(--steel)">All Chapters — Week by Week</SectionTitle>

        {/* Sort controls + division filter */}
        <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginBottom:14, alignItems:'center' }}>
          <span style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.12em', textTransform:'uppercase', color:'var(--mid)', alignSelf:'center', marginRight:4 }}>Sort by:</span>
          {[['total','Total'],['name','Name'],['1','Wk 1'],['2','Wk 2'],['3','Wk 3'],['4','Wk 4'],['5','Wk 5'],['6','Wk 6']].map(([key,label]) => (
            <button key={key} onClick={() => { setSortBy(key); sMain.reset() }} style={{
              fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.1em', textTransform:'uppercase',
              padding:'4px 10px', borderRadius:4, border:'1px solid var(--border)',
              background: sortBy === key && !sMain.key ? 'var(--ink)' : 'transparent',
              color: sortBy === key && !sMain.key ? 'var(--cream)' : 'var(--mid)',
              cursor:'pointer', transition:'all 0.15s'
            }}>{label}</button>
          ))}
          <div style={{ width:1, height:18, background:'var(--border)', margin:'0 4px', alignSelf:'center' }} />
          <span style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.12em', textTransform:'uppercase', color:'var(--mid)', alignSelf:'center', marginRight:2 }}>Division:</span>
          <button onClick={() => setTableClass('all')} style={{
            fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.1em', textTransform:'uppercase',
            padding:'4px 10px', borderRadius:4, border:'1px solid var(--border)',
            background: tableClass === 'all' ? 'var(--ink)' : 'transparent',
            color: tableClass === 'all' ? 'var(--cream)' : 'var(--mid)',
            cursor:'pointer', transition:'all 0.15s'
          }}>All</button>
          {CLASSIFICATIONS.map(cls => (
            <button key={cls} onClick={() => setTableClass(tableClass === cls ? 'all' : cls)} style={{
              fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.1em',
              padding:'4px 10px', borderRadius:4, border:'1px solid var(--border)',
              background: tableClass === cls ? 'var(--steel)' : 'transparent',
              color: tableClass === cls ? 'var(--cream)' : 'var(--mid)',
              cursor:'pointer', transition:'all 0.15s'
            }}>{cls}</button>
          ))}
        </div>

        <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', fontFamily:'var(--mono)', fontSize:10, color:'var(--mid)', margin:'0 0 8px' }}>
          <span>Shaded against each chapter's own average in other seasons:</span>
          <span style={{ display:'inline-flex', alignItems:'center', gap:3 }}>
            <span>▼ below</span>
            {[0.72, 0.42, 0.04, 0.42, 0.72].map((a, i) => (
              <span key={i} style={{ width:18, height:12, borderRadius:2, background: i < 2 ? `rgba(206,46,46,${a})` : i === 2 ? 'rgba(15,13,11,0.04)' : `rgba(34,139,76,${a})`, border:'1px solid var(--border)' }} />
            ))}
            <span>above ▲</span>
          </span>
          <span>· hover a cell for the numbers{inProgress ? ' · a week is shaded once 90% of its games have a chapter' : ''}</span>
        </div>
        {/* as wide as the table needs (past the page column if it must), up to the screen's width; scrolls only on narrow screens */}
        <div style={{ overflow:'auto', borderRadius:10, border:'1px solid var(--border)', width:'max-content', minWidth:'100%', maxWidth:'calc(100vw - 32px)',
                      position:'relative', left:'50%', transform:'translateX(-50%)' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12, background:'var(--surface)', minWidth:700 }}>
            <thead>
              <tr style={{ background:'rgba(15,13,11,0.03)' }}>
                <SortTh s={sMain} k="code" text style={{ ...thStyle, textAlign:'left', position:'sticky', left:0, background:'rgba(245,240,232,0.98)' }}>Chapter</SortTh>
                {WEEKS.map(w => future(w)
                  ? <th key={w} style={{ ...thStyle, opacity:0.55 }} title={UPCOMING_TIP}>Wk {w}<div style={{ fontSize:8, letterSpacing:0, textTransform:'none', fontWeight:400, fontStyle:'italic' }}>{UPCOMING}</div></th>
                  : <SortTh key={w} s={sMain} k={`w${w}`} style={thStyle}>Wk {w}{inProgress && Number(w) <= playedThrough && !shadeWeek(w) && weekCover[w].n > 0 &&
                  <div style={{ fontSize:8, letterSpacing:0, textTransform:'none', color:'var(--mid)', fontWeight:400 }}>{weekCover[w].in} of {weekCover[w].n} in</div>}</SortTh>)}
                <SortTh s={sMain} k="total" style={{ ...thStyle, color:'var(--burnt)' }}>Total</SortTh>
                <SortTh s={sMain} k="hist" style={thStyle} title="Average games per season in the other seasons on the site, counting the seasons the chapter worked playoff games">{playedThrough < 6 ? `Hist. Avg thru Wk ${playedThrough}` : 'Hist. Avg'}</SortTh>
                <SortTh s={sMain} k="vs" style={thStyle} title="How far this season's total is above or below the historical average, as a percent of the average (67 vs 54.3 avg = +23%)">This Year vs Avg</SortTh>
                <SortTh s={sMain} k="vs2" style={thStyle} title="How far the historical average is above or below this season's total, as a percent of this season (54.3 avg vs 67 = −19%)">Avg vs This Year</SortTh>
                <SortTh s={sMain} k="pct" style={thStyle}>% of Games</SortTh>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const divisionTotal = tableClass === 'all'
                  ? totalGames
                  : sorted.reduce((s, ch) => s + WEEKS.reduce((ws, w) => ws + (ch.weeks?.[w]?.classifications?.[tableClass] || 0), 0), 0)
                const weekVal = (ch, w) => tableClass === 'all' ? (ch.weeks?.[w]?.total ?? 0) : (ch.weeks?.[w]?.classifications?.[tableClass] || 0)
                const totalOf = ch => tableClass === 'all' ? (ch.total || 0) : WEEKS.reduce((s, w) => s + (ch.weeks?.[w]?.classifications?.[tableClass] || 0), 0)
                return more.cut(sMain.sort(sorted, { code: ch => ch.code, total: totalOf, hist: ch => histAvg[ch.code] ? histAvg[ch.code].avg : null,
                  vs2: ch => histAvg[ch.code] && totalOf(ch) > 0 ? (histAvg[ch.code].avg - totalOf(ch)) / totalOf(ch) : null,
                  vs: ch => histAvg[ch.code]?.avg > 0 ? (totalOf(ch) - histAvg[ch.code].avg) / histAvg[ch.code].avg : null,
                  pct: ch => divisionTotal > 0 ? totalOf(ch) / divisionTotal : 0, ...Object.fromEntries(WEEKS.map(w => [`w${w}`, ch => weekVal(ch, w)])) })).map((ch, idx) => {
                const rowTotal = totalOf(ch)
                const pct = divisionTotal > 0 ? ((rowTotal / divisionTotal) * 100).toFixed(1) : '0.0'
                return (
                  <tr
                    key={ch.code}
                    onClick={() => setSelectedChapter(ch.code === selectedChapter ? null : ch.code)}
                    style={{
                      borderBottom:'1px solid rgba(15,13,11,0.05)',
                      background: ch.code === selectedChapter ? 'rgba(253,208,35,0.06)' : idx % 2 === 0 ? 'transparent' : 'rgba(15,13,11,0.015)',
                      cursor:'pointer',
                      transition:'background 0.1s'
                    }}
                  >
                    <td style={{
                      ...tdStyle, position:'sticky', left:0, zIndex:1,
                      background: ch.code === selectedChapter ? 'rgba(253,208,35,0.1)' : idx % 2 === 0 ? 'var(--surface)' : 'rgba(245,240,232,0.98)',
                    }}>
                      <span style={{ display:'inline-block', width:8, height:8, borderRadius:2, background:chapterColor(ch.code), marginRight:6 }} />
                      <span style={{ fontFamily:'var(--mono)', fontSize:11, fontWeight:500, color:'var(--ink)' }}>{ch.code}</span>
                      <span style={{ fontFamily:'DM Sans', fontSize:11, color:'var(--mid)', marginLeft:8 }}>{ch.name}</span>
                    </td>
                    {WEEKS.map(w => {
                      if (future(w)) return <td key={w} title={UPCOMING_TIP} style={{ ...tdStyle, ...upcomingCell, textAlign:'center' }} />
                      const val = tableClass === 'all'
                        ? (ch.weeks?.[w]?.total ?? 0)
                        : (ch.weeks?.[w]?.classifications?.[tableClass] || 0)
                      return (
                        (() => {
                        const avg = histAvg[ch.code]?.weeks[w]
                        const h = shadeWeek(w) ? heat(val, avg) : null
                        return (
                        <td key={w} title={h ? `Week ${w}: ${val} games vs. ${avg.toFixed(1)} average (${pctOff(val, avg)})` : undefined}
                            style={{ ...tdStyle, textAlign:'center', fontFamily:'var(--mono)', fontSize:11, background: h ? h.bg : undefined,
                                     boxShadow: h ? 'inset 0 0 0 1px var(--surface)' : undefined }}>
                          <span style={{
                            display:'inline-block', minWidth:28, padding:'1px 0',
                            fontWeight: val > 0 ? 600 : 400,
                            color: h?.strong ? '#fff' : val > 0 ? 'var(--ink)' : 'rgba(15,13,11,0.35)'
                          }}>{val}{arrow(h)}</span>
                          {histAvg[ch.code] && (
                            <div title={`Average in week ${w}, ${histAvg[ch.code].seasons} other season${histAvg[ch.code].seasons === 1 ? '' : 's'}`}
                                 style={{ fontSize:9, color: h?.strong ? 'rgba(255,255,255,0.85)' : 'var(--mid)', opacity:0.85, marginTop:1 }}>
                              avg {histAvg[ch.code].weeks[w].toFixed(1)}
                            </div>
                          )}
                        </td>
                        )
                        })()
                      )
                    })}
                    {(() => {
                      const allIn = WEEKS.filter(w => Number(w) <= playedThrough).every(shadeWeek)
                      const h = allIn ? heat(rowTotal, histAvg[ch.code]?.avg) : null
                      return (
                        <td title={h ? `${rowTotal} games vs. ${histAvg[ch.code].avg.toFixed(1)} average through week ${playedThrough} (${pctOff(rowTotal, histAvg[ch.code].avg)})` : undefined}
                            style={{ ...tdStyle, textAlign:'center', fontFamily:"'Bebas Neue', sans-serif", fontSize:18,
                                     color: h?.strong ? '#fff' : 'var(--burnt)', background: h ? h.bg : undefined, boxShadow: h ? 'inset 0 0 0 1px var(--surface)' : undefined }}>
                          {rowTotal}{arrow(h)}
                        </td>
                      )
                    })()}
                    <td style={{ ...tdStyle, textAlign:'center', fontFamily:"'Bebas Neue', sans-serif", fontSize:18, color:'var(--mid)' }}
                        title={histAvg[ch.code] ? `Average of ${histAvg[ch.code].seasons} season${histAvg[ch.code].seasons === 1 ? '' : 's'}` : 'No other seasons on record'}>
                      {histAvg[ch.code] ? histAvg[ch.code].avg.toFixed(1) : '—'}
                    </td>
                    {(() => {
                      const a = histAvg[ch.code]?.avg
                      if (!(a > 0)) return <><td style={{ ...tdStyle, textAlign:'center', color:'var(--mid)' }}>{histAvg[ch.code] ? pctOff(rowTotal, 0) : '—'}</td><td style={{ ...tdStyle, textAlign:'center', color:'var(--mid)' }}>—</td></>
                      const d = Math.round(100 * (rowTotal - a) / a)
                      const d2 = rowTotal > 0 ? Math.round(100 * (a - rowTotal) / rowTotal) : null
                      const allIn = WEEKS.filter(w => Number(w) <= playedThrough).every(shadeWeek)
                      const cell = { ...tdStyle, textAlign:'center', fontFamily:'var(--mono)', fontSize:12, fontWeight:600,
                                     color: d > 0 ? '#2E7D32' : d < 0 ? '#C62828' : 'var(--mid)', fontStyle: allIn ? 'normal' : 'italic', opacity: allIn ? 1 : 0.75 }
                      return (<>
                        <td title={`${rowTotal} games vs. ${a.toFixed(1)} average through week ${playedThrough}${allIn ? '' : ' (this round is still being filled in)'}`}
                            style={{ ...tdStyle, textAlign:'center', fontFamily:'var(--mono)', fontSize:12, fontWeight:600,
                                     color: d > 0 ? '#2E7D32' : d < 0 ? '#C62828' : 'var(--mid)', fontStyle: allIn ? 'normal' : 'italic', opacity: allIn ? 1 : 0.75 }}>
                          {d > 0 ? '+' : ''}{d}%{allIn ? '' : '*'}
                        </td>
                        <td title={d2 == null ? 'No games yet this season' : `${a.toFixed(1)} average vs. ${rowTotal} games this season: the average is ${Math.abs(d2)}% ${d2 < 0 ? 'below' : 'above'} this year`} style={cell}>
                          {d2 == null ? '—' : <>{d2 > 0 ? '+' : ''}{d2}%{allIn ? '' : '*'}</>}
                        </td>
                      </>)
                    })()}
                    <td style={{ ...tdStyle, textAlign:'center' }}>
                      <PctBar pct={parseFloat(pct)} />
                    </td>
                  </tr>
                )
              })
              })()}
            </tbody>
          </table>
        </div>
        <ShowMore c={more} total={sorted.length} noun="chapters" />
        {inProgress && !WEEKS.filter(w => Number(w) <= playedThrough).every(shadeWeek) && (
          <div style={{ fontFamily:'var(--mono)', fontSize:10, color:'var(--mid)', marginTop:8 }}>
            * Week {playedThrough} assignments are still coming in, so both percent columns will change as the rest are added.
          </div>
        )}
      </div>

      {/* ── BAR CHART ── */}
      <div style={{ marginBottom:48 }}>
        <SectionLabel>Visual Overview</SectionLabel>
        <SectionTitle accent="var(--burnt)">Games by Chapter</SectionTitle>

        {/* Filters */}
        <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom:20 }}>
          <FilterGroup
            label="Week"
            options={[['all','All Weeks'], ...WEEKS.map(w => [w, ROUND_LABELS[w]])]}
            value={selectedWeek}
            onChange={setSelectedWeek}
          />
          <FilterGroup
            label="Classification"
            options={[['all','All'], ...CLASSIFICATIONS.map(c => [c, c])]}
            value={filterClass}
            onChange={setFilterClass}
            byeKeys={BYE_CLASSIFICATIONS[selectedWeek] || []}
          />
        </div>

        {/* how to use the chart */}
        <div style={{
          display:'flex', alignItems:'center', gap:12, marginBottom:14, padding:'12px 16px',
          background:'rgba(70,29,124,0.07)', border:'1px solid rgba(70,29,124,0.25)', borderLeft:'3px solid var(--burnt)', borderRadius:8,
        }}>
          <span style={{ fontSize:20, lineHeight:1 }} aria-hidden="true">👆</span>
          <div style={{ fontSize:13, color:'var(--ink)', lineHeight:1.5 }}>
            {selectedChapterData
              ? <>Showing <strong>{CHAPTER_NAMES[selectedChapterData.code] || selectedChapterData.code}</strong> below. Click another bar to switch chapters, or the same bar again to close it.</>
              : <><strong>Click any chapter's bar</strong> to see every game that chapter is working: matchups, sites, dates and kickoff times, with a week-by-week breakdown. You can also click a chapter's row in the table further down.</>}
          </div>
        </div>

        <div style={{ display:'flex', gap:16, alignItems:'stretch' }}>
          <div style={{ flex:1, background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'24px 8px 8px', cursor:'pointer' }}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={barData} margin={{ top:4, right:8, left:0, bottom:30 }}>
                <XAxis dataKey="code" tick={{ fontFamily:'DM Mono', fontSize:9, fill:'var(--mid)' }} angle={-45} textAnchor="end" />
                <YAxis tick={{ fontFamily:'DM Mono', fontSize:9, fill:'var(--mid)' }} width={28} />
                <Tooltip
                  formatter={(v) => [v, 'Games']}
                  contentStyle={{ fontFamily:'DM Mono', fontSize:11, border:'1px solid var(--border)', borderRadius:6 }}
                />
                <Bar dataKey="value" radius={[3,3,0,0]}>
                  {barData.map((entry, i) => (
                    <Cell key={entry.code}
                      fill={chapterColor(entry.code)}
                      fillOpacity={entry.value === 0 ? 0.2 : selectedChapter && entry.code !== selectedChapter ? 0.25 : 0.9}
                      stroke={entry.code === selectedChapter ? 'var(--ink)' : 'none'} strokeWidth={1.5}
                      onClick={() => setSelectedChapter(entry.code === selectedChapter ? null : entry.code)}
                      style={{ cursor:'pointer' }}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{
            background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10,
            padding:'20px 24px', display:'flex', flexDirection:'column',
            alignItems:'center', justifyContent:'center', minWidth:140
          }}>
            <div style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.14em', textTransform:'uppercase', color:'var(--mid)', marginBottom:4, textAlign:'center' }}>
              {selectedWeek === 'all' ? 'All Rounds' : ROUND_LABELS[selectedWeek]}
            </div>
            <div style={{ fontFamily:"'Bebas Neue', sans-serif", fontSize: scheduled != null ? 64 : 96, lineHeight:1, color:'var(--ink)', whiteSpace:'nowrap' }}>
              {filteredTotal}{scheduled != null && <span style={{ color:'var(--mid)' }}>/{scheduled}</span>}
            </div>
            <div style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.14em', textTransform:'uppercase', color:'var(--mid)', marginTop:4, textAlign:'center' }}>
              {scheduled != null ? 'games assigned' : 'games'}
            </div>
            {scheduled != null && (
              <div style={{ width:'100%', marginTop:12 }}>
                <div style={{ height:6, borderRadius:3, background:'rgba(15,13,11,0.08)', overflow:'hidden' }}>
                  <div style={{ width:`${pctDone}%`, height:'100%', background:'var(--burnt)' }} />
                </div>
                <div style={{ fontFamily:'var(--mono)', fontSize:11, color:'var(--ink)', marginTop:6, textAlign:'center' }}>
                  {pctDone}% complete
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── CHAPTER DETAIL (drill-in) ── */}
      {selectedChapterData && (
        <div ref={detailRef} style={{ marginBottom:48, scrollMarginTop:90 }}>
          <SectionLabel>Chapter Detail</SectionLabel>
          <SectionTitle accent="var(--gold)" numbered={false}>{CHAPTER_NAMES[selectedChapterData.code] || selectedChapterData.name} ({selectedChapterData.code})</SectionTitle>

          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
            {/* Weekly summary table */}
            <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, overflow:'hidden' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                <thead>
                  <tr style={{ background:'rgba(15,13,11,0.03)' }}>
                    <SortTh s={sWeek} k="week" text style={thStyle}>Week</SortTh>
                    <SortTh s={sWeek} k="round" text style={thStyle}>Round</SortTh>
                    <SortTh s={sWeek} k="games" style={thStyle}>Games</SortTh>
                    <SortTh s={sWeek} k="running" style={thStyle}>Cumulative</SortTh>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    let run = 0
                    const list = WEEKS.map(w => {
                      const games = selectedChapterData.weeks?.[w]?.total ?? 0
                      run += games
                      return { w, games, running: run }
                    })
                    // rounds not played yet stay at the end, in round order
                    return [...sWeek.sort(list.filter(x => !future(x.w)), { week: x => Number(x.w), round: x => ROUND_LABELS[x.w], games: x => x.games, running: x => x.running }),
                            ...list.filter(x => future(x.w))].map(({ w, games, running }) => {
                      return (
                        <tr key={w} onClick={() => games && setDetailWeek(detailWeek === w ? 'all' : w)}
                          title={games ? 'Show these games below' : undefined}
                          style={{ borderBottom:'1px solid rgba(15,13,11,0.05)', cursor: games ? 'pointer' : 'default',
                                   background: detailWeek === w ? 'rgba(253,208,35,0.12)' : undefined }}>
                          <td style={{ ...tdStyle, textAlign:'center' }}>{w}</td>
                          <td style={{ ...tdStyle, color:'var(--mid)', fontSize:11, textAlign:'center' }}>{ROUND_LABELS[w]}</td>
                          {future(w)
                            ? <td colSpan={2} title={UPCOMING_TIP} style={{ ...tdStyle, ...upcomingCell, textAlign:'center' }}>{UPCOMING}</td>
                            : <>
                          <td style={{ ...tdStyle, fontWeight:500, textAlign:'center' }}>{games}</td>
                          <td style={{ ...tdStyle, color:'var(--burnt)', fontFamily:'var(--mono)', fontSize:11, textAlign:'center' }}>
                            {running}
                          </td></>}
                        </tr>
                      )
                    })
                  })()}
                  <tr style={{ background:'rgba(253,208,35,0.06)' }}>
                    <td colSpan={2} style={{ ...tdStyle, fontFamily:'var(--mono)', fontSize:10, textTransform:'uppercase', letterSpacing:'0.1em', color:'var(--mid)' }}>Post-Season Total</td>
                    <td colSpan={2} style={{ ...tdStyle, fontFamily:"'Bebas Neue', sans-serif", fontSize:22, color:'var(--burnt)', textAlign:'center' }}>
                      {selectedChapterData.total}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Classification breakdown mini-chart */}
            <ClassificationBreakdown chapter={selectedChapterData} />
          </div>

          <ChapterGames
            games={(data?.games || []).filter(g => g.chapter === selectedChapterData.code)}
            week={detailWeek} setWeek={setDetailWeek}
            cls={detailClass} setCls={setDetailClass}
            inProgress={data?.season?.status === 'in_progress'}
          />
        </div>
      )}
    </div>
  )
}

function FilterGroup({ label, options, value, onChange, byeKeys = [] }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:4 }}>
      <span style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.12em', textTransform:'uppercase', color:'var(--mid)', marginRight:2 }}>{label}:</span>
      <div style={{ display:'flex', gap:3, flexWrap:'wrap' }}>
        {options.map(([key, lbl]) => {
          const isBye = byeKeys.includes(key)
          const isActive = value === key
          return (
            <button key={key} onClick={() => onChange(isBye ? 'all' : key)}
              title={isBye ? 'Bye week — 1A divisions do not play in Week 5' : undefined}
              style={{
                fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.08em',
                padding:'3px 8px', borderRadius:3, border:'1px solid var(--border)',
                background: isActive && !isBye ? 'var(--ink)' : 'transparent',
                color: isBye ? 'rgba(15,13,11,0.25)' : isActive ? 'var(--cream)' : 'var(--mid)',
                cursor: isBye ? 'default' : 'pointer',
                whiteSpace:'nowrap', textDecoration: isBye ? 'line-through' : 'none',
                position:'relative'
              }}>
              {lbl}
              {isBye && (
                <span style={{
                  position:'absolute', top:-6, right:-2,
                  fontFamily:'var(--mono)', fontSize:7, letterSpacing:'0.05em',
                  color:'var(--mid)', background:'var(--surface)',
                  padding:'0 2px', borderRadius:2
                }}>BYE</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function ClassificationBreakdown({ chapter }) {
  const more = useCollapse()
  const totals = CLASSIFICATIONS.map(cls => ({
    cls,
    value: WEEKS.reduce((s, w) => s + (chapter.weeks?.[w]?.classifications?.[cls] || 0), 0)
  })).filter(d => d.value > 0)

  if (totals.length === 0) {
    return (
      <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:24, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--mid)', fontSize:12 }}>
        No classification data
      </div>
    )
  }

  return (
    <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'20px 16px' }}>
      <div style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.14em', textTransform:'uppercase', color:'var(--mid)', marginBottom:14 }}>
        Games by Classification (Post-Season Total)
      </div>
      {more.cut(totals.sort((a,b)=>b.value-a.value)).map(({ cls, value }, i) => (
        <div key={cls} style={{ marginBottom:8 }}>
          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
            <span style={{ fontFamily:'var(--mono)', fontSize:10, color:'var(--ink)' }}>{cls}</span>
            <span style={{ fontFamily:'var(--mono)', fontSize:10, color:'var(--burnt)', fontWeight:500 }}>{value}</span>
          </div>
          <div style={{ height:4, background:'rgba(15,13,11,0.07)', borderRadius:2 }}>
            <div style={{
              height:'100%', borderRadius:2,
              width: `${(value / totals[0].value) * 100}%`,
              background: COLORS[i % COLORS.length]
            }} />
          </div>
        </div>
      ))}
      <ShowMore c={more} total={totals.length} noun="classes" />
    </div>
  )
}

function PctBar({ pct }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:6 }}>
      <div style={{ flex:1, height:4, background:'rgba(15,13,11,0.07)', borderRadius:2, minWidth:40 }}>
        <div style={{
          height:'100%', borderRadius:2,
          width:`${Math.min(pct * 3, 100)}%`,
          background:'var(--burnt)', opacity:0.6
        }} />
      </div>
      <span style={{ fontFamily:'var(--mono)', fontSize:9, color:'var(--mid)', width:32, textAlign:'right' }}>{pct}%</span>
    </div>
  )
}

const thStyle = {
  textAlign:'center', padding:'9px 12px',
  fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.12em',
  textTransform:'uppercase', color:'var(--mid)',
  borderBottom:'1px solid var(--border)', whiteSpace:'nowrap'
}

const tdStyle = {
  padding:'9px 12px', verticalAlign:'middle'
}


// Every game a chapter worked, filterable by week (click a row in the weekly table) and class
function ChapterGames({ games, week, setWeek, cls, setCls, inProgress }) {
  const dctf = useDctfTeams()
  const more = useCollapse()
  const s = useSort()
  const classes = CLASSIFICATIONS.filter(c => games.some(g => g.classification === c && (week === 'all' || String(g.week) === week)))
  const shown = games
    .filter(g => (week === 'all' || String(g.week) === week) && (cls === 'all' || g.classification === cls))
    .sort((a, b) => a.week - b.week || CLASSIFICATIONS.indexOf(a.classification) - CLASSIFICATIONS.indexOf(b.classification))
  if (!games.length) return null

  const chip = (active) => ({
    fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.08em', padding:'4px 10px', borderRadius:3,
    border:'1px solid var(--border)', cursor:'pointer',
    background: active ? 'var(--ink)' : 'transparent', color: active ? 'var(--cream)' : 'var(--mid)'
  })
  const team = (name, score, other) => {
    const won = score != null && other != null && score > other
    return <span style={{ fontWeight: won ? 600 : 400, color: won ? 'var(--ink)' : 'var(--mid)' }}>{name}{score != null ? ` ${score}` : ''}</span>
  }

  return (
    <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, overflow:'hidden', marginTop:14 }}>
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:8, padding:'12px 16px', borderBottom:'1px solid var(--border)' }}>
        <div style={{ fontFamily:'var(--mono)', fontSize:10, letterSpacing:'0.14em', textTransform:'uppercase', color:'var(--mid)' }}>
          Games · {week === 'all' ? 'All Weeks' : ROUND_LABELS[week]} · {shown.length}
          {week !== 'all' && (
            <button onClick={() => setWeek('all')} style={{ ...chip(false), marginLeft:8 }}>Show all weeks</button>
          )}
        </div>
        <div style={{ display:'flex', gap:4, flexWrap:'wrap' }}>
          <button onClick={() => setCls('all')} style={chip(cls === 'all')}>All</button>
          {classes.map(c => <button key={c} onClick={() => setCls(c)} style={chip(cls === c)}>{c}</button>)}
        </div>
      </div>
      <div style={{ overflowX:'auto' }}>
        <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
          <thead>
            <tr style={{ background:'rgba(15,13,11,0.03)' }}>
              <SortTh s={s} k="week" text style={thStyle}>Week</SortTh>
              <SortTh s={s} k="cls" text style={thStyle}>Class</SortTh>
              <SortTh s={s} k="game" text style={{ ...thStyle, textAlign:'left' }}>Game</SortTh>
              <SortTh s={s} k="site" text style={{ ...thStyle, textAlign:'left' }}>Site</SortTh>
              <th style={{ ...thStyle, textAlign:'left' }}>Dave Campbell's</th>
            </tr>
          </thead>
          <tbody>
            {more.cut(s.sort(shown, { week: g => g.week, cls: g => CLASSIFICATIONS.indexOf(g.classification), game: g => `${g.team1} vs ${g.team2}`, site: g => g.site ? placeName(g) : null })).map((g, i) => (
              <tr key={i} style={{ borderBottom:'1px solid rgba(15,13,11,0.05)' }}>
                <td style={{ ...tdStyle, textAlign:'center', whiteSpace:'nowrap' }}>{ROUND_LABELS[g.week] || g.week}</td>
                <td style={{ ...tdStyle, textAlign:'center', fontFamily:'var(--mono)', fontSize:10, color:'var(--steel)', whiteSpace:'nowrap' }}>{g.classification}</td>
                <td style={tdStyle}>{team(g.team1, g.score1, g.score2)} <span style={{ color:'var(--mid)' }}>vs</span> {team(g.team2, g.score2, g.score1)}</td>
                <td style={{ ...tdStyle, color:'var(--mid)', fontSize:11 }}>
                  {g.site
                    ? (g.map_link || (g.lat != null && g.lng != null))
                      ? <a href={g.map_link || `https://www.google.com/maps?q=${g.lat},${g.lng}`} target="_blank" rel="noopener noreferrer" style={{ color:'var(--ink)' }}>{placeName(g)}</a>
                      : placeName(g)
                    : (inProgress ? 'TBD' : '—')}
                  {(g.date || inProgress) && <span style={{ fontFamily:'var(--mono)', fontSize:10, marginLeft:6 }}>{g.date ? gameWhen(g) : 'Date TBD'}</span>}
                  {' '}<ChangeBadge game={g} />{' '}<UilTag game={g} />
                  <ChangeDetail game={g} />
                </td>
                <td style={tdStyle}><DctfLinks game={g} teams={dctf} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ShowMore c={more} total={shown.length} noun="games" style={{ margin:'8px 16px 12px' }} />
    </div>
  )
}
