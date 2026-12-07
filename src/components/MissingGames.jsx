import { currentWeek } from '../upcoming'
import React from 'react'
import { placeName, gameWhen } from '../placeName'
import { ChangeBadge, ChangeDetail } from '../changes'
import { useSort, SortTh } from '../sortable'

const ROUNDS = { 1:'Bi-District', 2:'Area', 3:'Regionals', 4:'Quarterfinals', 5:'Semifinals', 6:'Championship' }
const CLASSES = ['1A D1','1A D2','2A D1','2A D2','3A D1','3A D2','4A D1','4A D2','5A D1','5A D2','6A D1','6A D2']
export const SHOW_AT_MOST = 10
export const ENTERED_SHARE = 0.75   // Regionals on: share of the round's games with a chapter before the unassigned list shows

const DAY = 86400000
const todayCT = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })
// the Tuesday on or before a YYYY-MM-DD game date
const tuesdayOf = d => {
  const t = new Date(d + 'T12:00:00Z')
  return new Date(t - ((t.getUTCDay() + 5) % 7) * DAY).toISOString().slice(0, 10)
}
// true once it's the Tuesday of this round's game week; rounds with no dates yet count a week
// after the round before
export function roundOpen(games, week) {
  for (let w = week, back = 0; w >= 1; w--, back++) {
    const dates = games.filter(g => g.week === w && g.date).map(g => g.date.slice(0, 10)).sort()
    if (dates.length) {
      const tue = new Date(new Date(tuesdayOf(dates[0]) + 'T12:00:00Z').getTime() + back * 7 * DAY).toISOString().slice(0, 10)
      return todayCT() >= tue
    }
  }
  return false
}   // the list appears once this round is down to this many unassigned games

// While a season is in progress: the current round's games that no chapter has claimed yet, and
// the ones with no site on the map yet. Each list shows only once it is down to SHOW_AT_MOST games
// (the unassigned list, from Regionals on: once ENTERED_SHARE of the round's games have a chapter),
// so it doesn't fill the page early in the week before brackets and assignments come in.
export default function MissingGames({ data, onSubmit }) {
  const sortChapter = useSort(), sortPin = useSort()
  if (data?.season?.status !== 'in_progress') return null
  const games = data.games || []
  const week = currentWeek(games) || 0
  const round = games.filter(g => g.week === week)
  const order = (a, b) => CLASSES.indexOf(a.classification) - CLASSES.indexOf(b.classification) || (a.date || '').localeCompare(b.date || '')
  const noChapter = round.filter(g => !g.chapter).sort(order)
  const noPin = round.filter(g => g.lat == null || g.lng == null).sort(order)
  // Regionals on, the rounds are small, so the unassigned list shows once 75% of the round's games have a chapter
  const showChapter = noChapter.length > 0 && (week >= 3
    ? (round.length - noChapter.length) / round.length >= ENTERED_SHARE
    : noChapter.length <= SHOW_AT_MOST)
  const showPin = noPin.length > 0 && noPin.length <= SHOW_AT_MOST
  if (!showChapter && !showPin) return null

  const th = { fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.12em', textTransform:'uppercase', color:'var(--mid)', textAlign:'left', padding:'8px 12px', fontWeight:500 }
  const td = { padding:'8px 12px', fontSize:12, color:'var(--ink)', borderTop:'1px solid rgba(15,13,11,0.06)' }
  // alert: the unassigned-games header, drawn to catch the eye (gold band, pulsing dot, larger type)
  const head = (title, line, button, alert) => (
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:10, padding: alert ? '16px 18px' : '14px 16px',
      borderBottom:'1px solid var(--border)', borderTop:'1px solid var(--border)', marginTop:-1, background: alert ? 'rgba(253,208,35,0.22)' : 'transparent' }}>
      <div>
        <div style={{ fontFamily:'var(--mono)', fontSize: alert ? 11 : 10, letterSpacing:'0.16em', textTransform:'uppercase', color:'var(--burnt)', marginBottom:4, fontWeight: alert ? 700 : 400, display:'flex', alignItems:'center', gap:8 }}>
          {alert && <span className="mg-pulse" />}
          {ROUNDS[week] || `Week ${week}`} · {title}
        </div>
        <div style={{ fontSize: alert ? 17 : 14, fontWeight: alert ? 600 : 400, color:'var(--ink)' }}>{line}</div>
      </div>
      {button}
    </div>
  )
  const table = (rows, last, s) => {
    const list = s.sort(rows, { cls: g => g.classification, game: g => `${g.team1} vs ${g.team2}`, last: g => last === 'Chapter' ? (g.chapter || null) : (g.site ? placeName(g) : null), when: g => g.date || null })
    return (
    <div style={{ overflowX:'auto' }}>
      <table style={{ width:'100%', borderCollapse:'collapse' }}>
        <thead><tr><SortTh s={s} k="cls" text style={th}>Class</SortTh><SortTh s={s} k="game" text style={th}>Game</SortTh><SortTh s={s} k="last" text style={th}>{last}</SortTh><SortTh s={s} k="when" text style={th}>When</SortTh></tr></thead>
        <tbody>
          {list.map((g, i) => (
            <tr key={i}>
              <td style={{ ...td, fontFamily:'var(--mono)', fontSize:10, color:'var(--steel)', whiteSpace:'nowrap' }}>{g.classification}</td>
              <td style={td}>{g.team1} <span style={{ color:'var(--mid)' }}>vs</span> {g.team2}</td>
              <td style={{ ...td, color:'var(--mid)' }}>{last === 'Chapter' ? (g.chapter || '—') : (g.site ? placeName(g) : 'TBD')}</td>
              <td style={{ ...td, fontFamily:'var(--mono)', fontSize:10, color:'var(--mid)', whiteSpace:'nowrap' }}>{g.date ? gameWhen(g) : 'TBD'} <ChangeBadge game={g} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    )
  }
  return (
    <div style={{ background:'var(--surface)', border: showChapter ? '2px solid var(--gold)' : '1px solid var(--border)', borderLeft: showChapter ? '6px solid var(--gold)' : undefined,
      boxShadow: showChapter ? '0 0 0 4px rgba(253,208,35,0.18), 0 4px 14px rgba(70,29,124,0.10)' : 'none', borderRadius:10, marginBottom:32, overflow:'hidden' }}>
      <style>{`.mg-pulse{width:10px;height:10px;border-radius:50%;background:var(--burnt);display:inline-block;animation:mgpulse 1.6s ease-out infinite}
        @keyframes mgpulse{0%{box-shadow:0 0 0 0 rgba(70,29,124,.55)}70%{box-shadow:0 0 0 9px rgba(70,29,124,0)}100%{box-shadow:0 0 0 0 rgba(70,29,124,0)}}
        @media (prefers-reduced-motion: reduce){.mg-pulse{animation:none}}`}</style>
      {showChapter && <>
        {head('Still unassigned', `${noChapter.length} of ${round.length} games ${noChapter.length === 1 ? "doesn't" : "don't"} have a chapter yet. Know who has one?`,
          onSubmit && (
            <button onClick={onSubmit} style={{
              fontFamily:'var(--mono)', fontSize:10, letterSpacing:'0.12em', textTransform:'uppercase', padding:'9px 16px',
              borderRadius:6, border:'none', background:'var(--burnt)', color:'#fff', cursor:'pointer',
            }}>Submit an assignment</button>
          ), true)}
        {table(noChapter, 'Site', sortChapter)}
      </>}
      {showPin && <>
        {head('Not on the map yet', `${noPin.length} of ${round.length} games ${noPin.length === 1 ? "isn't" : "aren't"} on the map yet.`)}
        {table(noPin, 'Site', sortPin)}
        <div style={{ padding:'8px 16px 10px', fontFamily:'var(--mono)', fontSize:10, color:'var(--mid)', borderTop:'1px solid rgba(15,13,11,0.06)' }}>
          {noPin.some(g => g.site) ? 'Some of these list a site that couldn\'t be placed on the map yet. ' : ''}The map checks for new sites every day.
        </div>
      </>}
    </div>
  )
}
