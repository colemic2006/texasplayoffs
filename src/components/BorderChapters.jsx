import React, { useEffect, useMemo, useState } from 'react'

// Border chapters (those whose area touches New Mexico, Oklahoma, Arkansas, Louisiana or Mexico) against the rest
// of the state: their share of each 11-man playoff round, from bi-district to the state final, next to their share
// of TASO's members. Six-man is counted separately, since nearly all of it is played in West Texas.
const BORDER = ['ELP', 'SPC', 'AMA', 'NTX', 'COM', 'BEA', 'SFA', 'PBC', 'RGV']
const NAMES = {
  ELP:'El Paso', SPC:'South Plains', AMA:'Amarillo', NTX:'North Texas', COM:'Commerce', BEA:'Southeast Texas',
  SFA:'Stephen F. Austin', PBC:'Permian Basin', RGV:'Rio Grande Valley',
}
const CODE = { WACO: 'WAC', ETX: 'TYL' }
const ROUNDS = ['Bi-District', 'Area', 'Regional', 'Quarterfinal', 'Semifinal', 'State final']
const ORANGE = '#C2571A'
const isSix = (cls, y) => /^(Six Man|6M)/.test(cls || '') || (y >= 2014 && /^1A/.test(cls || ''))

export default function BorderChapters({ allData = {}, years = [] }) {
  const [members, setMembers] = useState(null)
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/membership.json?v=${__BUILD_TIME__}`)
      .then(r => r.ok ? r.json() : null).then(setMembers).catch(() => setMembers({}))
  }, [])
  const seasons = years.filter(y => allData[y]?.games?.length).sort((a, b) => a - b)

  const s = useMemo(() => {
    const all = Array(6).fill(0), bor = Array(6).fill(0)
    const six = { all: 0, bor: 0 }
    const per = Object.fromEntries(BORDER.map(c => [c, { late: 0, fin: 0, six: 0 }]))
    for (const y of seasons) for (const g of allData[y].games) {
      const ch = CODE[g.chapter] || g.chapter
      if (!ch || !(g.week >= 1 && g.week <= 6)) continue
      const b = BORDER.includes(ch)
      if (isSix(g.classification, y)) {
        if (g.week === 6) { six.all++; if (b) { six.bor++; per[ch].six++ } }
        continue
      }
      all[g.week - 1]++
      if (b) { bor[g.week - 1]++; if (g.week >= 3) per[ch].late++; if (g.week === 6) per[ch].fin++ }
    }
    return { all, bor, six, per }
  }, [seasons.join(','), allData])

  if (!seasons.length || !s.all[0]) return null
  const m = members?.members || {}
  const mAll = Object.values(m).reduce((t, v) => t + v, 0)
  const mBor = BORDER.reduce((t, c) => t + (m[c] || 0), 0)
  const memShare = mAll ? 100 * mBor / mAll : null
  const pct = i => 100 * s.bor[i] / (s.all[i] || 1)
  const MAX = 25   // axis runs 0-25%
  const span = `${seasons[0]}–${seasons[seasons.length - 1]}`
  const fmt = n => n.toLocaleString()
  const mono = { fontFamily:'var(--mono)' }

  return (
    <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'18px 20px', margin:'0 0 32px', position:'relative', overflow:'hidden' }}>
      <div style={{ position:'absolute', top:0, left:0, right:0, height:3, background:ORANGE }} />
      <div style={{ ...mono, fontSize:10, letterSpacing:'0.16em', textTransform:'uppercase', color:'var(--mid)', marginBottom:6 }}>
        Border chapters vs. the rest of Texas · {seasons.length} seasons on the site ({span})
      </div>
      <div style={{ fontFamily:"'Bebas Neue', sans-serif", fontSize:26, lineHeight:1.1, color:'var(--ink)', marginBottom:8 }}>
        The deeper the round, the fewer games for border chapters
      </div>
      <p style={{ fontSize:14, color:'var(--ink)', marginBottom:14, maxWidth:820 }}>
        The nine chapters along the state line {memShare != null && <>have <strong>{memShare.toFixed(0)}% of TASO's members</strong> and </>}
        worked <strong>{pct(0).toFixed(0)}%</strong> of 11-man bi-district games. Their share falls every round after that:
        {' '}<strong>{pct(4).toFixed(1)}%</strong> of semifinals and <strong>{s.bor[5]} of {s.all[5]}</strong> 11-man state finals.
      </p>

      <div style={{ display:'flex', gap:16, flexWrap:'wrap', ...mono, fontSize:10, color:'var(--mid)', marginBottom:8 }}>
        <span><i style={{ display:'inline-block', width:10, height:10, background:ORANGE, borderRadius:2, marginRight:5, verticalAlign:'-1px' }} />Border chapters' share of the round's games</span>
        {memShare != null && <span><i style={{ display:'inline-block', width:0, height:10, borderLeft:'2px dashed var(--ink)', marginRight:6, verticalAlign:'-1px' }} />Their share of members ({memShare.toFixed(1)}%)</span>}
      </div>
      {ROUNDS.map((r, i) => (
        <div key={r} title={`${r}: border chapters worked ${fmt(s.bor[i])} of ${fmt(s.all[i])} 11-man games (${pct(i).toFixed(1)}%)`}
          style={{ display:'grid', gridTemplateColumns:'clamp(78px, 14vw, 120px) 1fr clamp(66px, 12vw, 110px)', gap:10, alignItems:'center', padding:'4px 0' }}>
          <span style={{ fontSize:13 }}>{r}</span>
          <div style={{ position:'relative', height:16, background:'rgba(15,13,11,.06)', borderRadius:3 }}>
            <div style={{ position:'absolute', left:0, top:0, bottom:0, width:`${Math.min(100, pct(i) / MAX * 100)}%`, background:ORANGE, borderRadius:3 }} />
            {memShare != null && <div style={{ position:'absolute', top:-3, bottom:-3, left:`${memShare / MAX * 100}%`, borderLeft:'2px dashed var(--ink)' }} />}
          </div>
          <span style={{ ...mono, fontSize:12, textAlign:'right' }}>{pct(i).toFixed(1)}%
            <em style={{ display:'block', fontStyle:'normal', fontSize:10, color:'var(--mid)' }}>{fmt(s.bor[i])} of {fmt(s.all[i])}</em></span>
        </div>
      ))}
      <div style={{ display:'grid', gridTemplateColumns:'clamp(78px, 14vw, 120px) 1fr clamp(66px, 12vw, 110px)', gap:10, ...mono, fontSize:10, color:'var(--mid)' }}>
        <span /><div style={{ position:'relative', height:12 }}>{[0, 10, 20].map(v => <span key={v} style={{ position:'absolute', left:`${v / MAX * 100}%`, transform: v ? 'translateX(-50%)' : 'none' }}>{v}%</span>)}</div><span />
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(250px, 1fr))', gap:'6px 18px', marginTop:16 }}>
        {BORDER.map(c => (
          <div key={c} style={{ display:'flex', gap:8, fontSize:12, alignItems:'baseline', borderBottom:'1px dotted var(--border)', padding:'3px 0' }}>
            <span style={{ flex:1, minWidth:0 }}><strong>{NAMES[c]}</strong>{m[c] ? <span style={{ color:'var(--mid)' }}> · {m[c]} members</span> : null}</span>
            <span style={{ ...mono, fontSize:11, color:'var(--mid)', whiteSpace:'nowrap' }}
              title={`${NAMES[c]}: ${s.per[c].late} 11-man games from the regional round on, ${s.per[c].fin} 11-man state finals, ${s.per[c].six} six-man finals (${span})`}>
              {s.per[c].late} late · {s.per[c].fin} final{s.per[c].fin === 1 ? '' : 's'}
            </span>
          </div>
        ))}
      </div>
      <p style={{ fontSize:12, color:'var(--mid)', marginTop:12, maxWidth:820 }}>
        "Late" is 11-man games from the regional round on; "finals" is 11-man state finals. Six-man is left out of the chart
        because nearly all of it is played in West Texas: border chapters worked {s.six.bor} of the {s.six.all} six-man finals
        in these seasons, mostly South Plains and Amarillo. Border chapters here are El Paso, South Plains, Amarillo,
        North Texas, Commerce, Southeast Texas (Beaumont), Stephen F. Austin, Permian Basin and Rio Grande Valley.
        Members are the latest TASO registration on file{members?.season ? ` (${members.season})` : ''}.
      </p>
    </div>
  )
}
