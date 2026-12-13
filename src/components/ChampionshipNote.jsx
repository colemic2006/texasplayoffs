import React from 'react'

// A season's closing note from the site owner, shown on This Season once its state finals have chapters.
// Add a year here to show one; the list of finals comes from the season's data.
const NOTES = {
  2026: {
    thanks: <>Thank you to everyone who sent me games this year and to those who contributed financially to keep this site running.
      This site exists because of you.</>,
  },
}
const ORDER = ['6A D1', '6A D2', '5A D1', '5A D2', '4A D1', '4A D2', '3A D1', '3A D2', '2A D1', '2A D2', '1A D1', '1A D2']

export default function ChampionshipNote({ data, year }) {
  const note = NOTES[year]
  const finals = (data?.games || []).filter(g => g.week === 6 && g.chapter)
    .sort((a, b) => ORDER.indexOf(a.classification) - ORDER.indexOf(b.classification))
  if (!note || !finals.length) return null
  const names = Object.fromEntries((data.chapters || []).map(c => [c.code, c.name]))
  const name = c => names[c] || c
  const chapters = [...new Set(finals.map(g => g.chapter))]
  return (
    <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'18px 20px', marginBottom:24, position:'relative', overflow:'hidden' }}>
      <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:'linear-gradient(90deg, var(--burnt) 0 70%, var(--gold) 70%)' }} />
      <div style={{ fontFamily:'var(--mono)', fontSize:10, letterSpacing:'0.16em', textTransform:'uppercase', color:'var(--burnt)', marginBottom:6 }}>
        {year} State Championships
      </div>
      <div style={{ fontFamily:"'Bebas Neue', sans-serif", fontSize:26, lineHeight:1.1, color:'var(--ink)', marginBottom:8 }}>
        Congratulations to the crews working the state finals
      </div>
      <p style={{ fontSize:14, color:'var(--ink)', marginBottom:12, maxWidth:820 }}>
        Working a state championship is the top of the profession. Congratulations to the officials of the{' '}
        {chapters.map((c, i) => <React.Fragment key={c}>{i ? (i === chapters.length - 1 ? ' and ' : ', ') : ''}<strong>{name(c)}</strong></React.Fragment>)}{' '}
        chapters who earned these games, and to every crew that worked this postseason.
      </p>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(240px, 1fr))', gap:'4px 18px', marginBottom:14 }}>
        {finals.map(g => (
          <div key={g.classification} style={{ display:'flex', gap:8, fontSize:12, alignItems:'baseline', borderBottom:'1px dotted var(--border)', padding:'3px 0' }}>
            <span style={{ fontFamily:'var(--mono)', fontSize:10, color:'var(--mid)', minWidth:44 }}>{g.classification}</span>
            <span style={{ flex:1, minWidth:0 }}>{g.team1} v {g.team2}</span>
            <strong style={{ color:'var(--burnt)', whiteSpace:'nowrap' }}>{name(g.chapter)}</strong>
          </div>
        ))}
      </div>
      <p style={{ fontSize:13, color:'var(--mid)', fontStyle:'italic', maxWidth:820 }}>{note.thanks}</p>
    </div>
  )
}
