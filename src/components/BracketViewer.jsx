import { currentWeek } from '../upcoming'
import { UilTag, UIL_TIP } from '../uilPick'
import { addBaseLayers } from '../baseLayers'
import React, { useState, useMemo, useEffect, useRef } from 'react'
import { placeName, gameWhen } from '../placeName'
import { UNASSIGNED, colorFor } from '../chapterColors'
import 'leaflet/dist/leaflet.css'
import BracketTree from './BracketTree'
import { hasChanges, ChangeBadge, ChangeDetail, changeText, ALERT } from '../changes'

const CLASSIFICATIONS = ['1A D1','1A D2','2A D1','2A D2','3A D1','3A D2','4A D1','4A D2','5A D1','5A D2','6A D1','6A D2','Six Man D1','Six Man D2']
const WEEKS = [1,2,3,4,5,6]
const ROUND_NAMES = {
  1: 'Bi-District / Area',
  2: 'Area',
  3: 'Regional Quarterfinals',
  4: 'Regional Semifinals',
  5: 'Regional Finals',
  6: 'State Championships',
}

const KNOWN_CHAPTERS = new Set(['ABI','AMA','AUS','BEA','STX','COM','CSC','CTX','DAL','ELP','FTW','HOU','NTX','PBC','PVC','RGV','SAT','SAN','SFA','SPC','TYL','WAC','WACO'])
const BAD_NAMES = new Set(['total bracket counts','totals','total','bye','filler',''])

function isValidTeam(name) {
  if (!name) return false
  const n = name.trim()
  if (!n || /^\d+$/.test(n) || (KNOWN_CHAPTERS.has(n.toUpperCase()) && n.toUpperCase() !== 'WACO') || BAD_NAMES.has(n.toLowerCase())) return false
  return true
}

function SectionLabel({ children }) {
  return <div style={{ fontFamily:'var(--mono)', fontSize:10, letterSpacing:'0.18em', textTransform:'uppercase', color:'var(--mid)', marginBottom:6 }}>{children}</div>
}

// Match a site string to the stadiums lookup
function findStadium(site, stadiums) {
  if (!site || !stadiums.length) return null
  const parts = site.split(',').map(s => s.trim())
  const name = parts[0]?.toLowerCase()
  const city = parts[1]?.toLowerCase()

  if (name && city) {
    const exact = stadiums.find(s => s.name.toLowerCase() === name && s.city.toLowerCase() === city)
    if (exact) return exact
  }
  if (name) {
    const byName = stadiums.find(s => s.name.toLowerCase() === name)
    if (byName) return byName
  }
  return null
}

export default function BracketViewer({ data, year }) {
  const [selectedWeek, setSelectedWeek] = useState(1)
  const [view, setViewState] = useState(() => { try { return localStorage.getItem('bracketView') || 'tree' } catch { return 'tree' } })
  const setView = v => { setViewState(v); try { localStorage.setItem('bracketView', v) } catch {} }
  const [classFilter, setClassFilter] = useState('all')
  const [picked, setPicked] = useState([])   // chapter codes and/or 'none' (unassigned); empty = all
  const toggleChapter = c => setPicked(p => p.includes(c) ? p.filter(x => x !== c) : [...p, c])
  const [showMap, setShowMap] = useState(false)
  const [stadiums, setStadiums] = useState([])
  const [mapMarkers, setMapMarkers] = useState([])

  // Load stadiums lookup once
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/stadiums.json`)
      .then(r => r.json())
      .then(d => setStadiums(d.stadiums || []))
      .catch(() => {})
  }, [])

  const allGames = useMemo(() => {
    if (!data?.games) return []
    return data.games.filter(g => isValidTeam(g.team1) && isValidTeam(g.team2))
  }, [data])

  const weekGames = useMemo(() => {
    let games = allGames.filter(g => g.week === selectedWeek)
    if (classFilter !== 'all') games = games.filter(g => g.classification === classFilter)
    if (picked.length) games = games.filter(g => picked.includes(g.chapter || 'none'))
    return games
  }, [allGames, selectedWeek, classFilter, picked])

  // chapters working the selected week, busiest first
  const weekChapters = useMemo(() => {
    const n = {}
    allGames.filter(g => g.week === selectedWeek && g.chapter).forEach(g => { n[g.chapter] = (n[g.chapter] || 0) + 1 })
    return Object.entries(n).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [allGames, selectedWeek])
  const weekUnassigned = allGames.filter(g => g.week === selectedWeek && !g.chapter).length
  useEffect(() => {
    // keep picks that still exist when changing weeks
    setPicked(p => p.filter(c => c === 'none' ? weekUnassigned > 0 : weekChapters.some(([k]) => k === c)))
  }, [weekChapters])

  const gamesByClass = useMemo(() => {
    const map = {}
    weekGames.forEach(g => {
      if (!map[g.classification]) map[g.classification] = []
      map[g.classification].push(g)
    })
    return map
  }, [weekGames])

  const activeClasses = CLASSIFICATIONS.filter(c => gamesByClass[c]?.length > 0)
  const weeksWithGames = WEEKS.filter(w => allGames.some(g => g.week === w))

  // a season in progress opens on its latest week
  useEffect(() => {
    if (data?.season?.status === 'in_progress' && weeksWithGames.length) {
      setSelectedWeek(currentWeek(allGames, weeksWithGames))
      setShowMap(true)
    }
  }, [data])

  // Map pins: game sites are placed ahead of time by scripts/season.py locate
  useEffect(() => {
    if (!showMap) return
    setMapMarkers(weekGames.filter(g => g.site && g.lat != null && g.lng != null).map(g => ({
      lat: g.lat, lng: g.lng, game: g,
      color: colorFor(picked, g.chapter || 'none'),
      stadium: findStadium(g.site, stadiums) || (g.stadium ? { name: g.stadium, city: g.city || '', map_link: g.map_link } : null),
    })))
  }, [showMap, weekGames, stadiums])

  const gamesWithSite = weekGames.filter(g => g.site)
  const chapterChip = (active, color) => ({
    fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.08em',
    padding:'4px 10px', borderRadius:3, border:`1px solid ${active && color ? color : 'var(--border)'}`,
    background: active ? color : 'transparent', color: active ? '#fff' : 'var(--mid)', cursor:'pointer'
  })

  return (
    <div>
      <SectionLabel>Brackets</SectionLabel>
      <div className="card-title" style={{
        fontFamily:"'Bebas Neue', sans-serif", fontSize:30, letterSpacing:0.5,
        color:'var(--ink)', marginBottom:20, paddingBottom:12,
        borderBottom:'1px solid var(--border)', display:'flex', alignItems:'center', gap:12
      }}>
        <div style={{ width:4, height:28, borderRadius:2, background:'var(--steel)', flexShrink:0 }} />
        Playoff Brackets · {year}
      </div>

      <div style={{ display:'flex', gap:4, marginBottom:18 }}>
        {[['tree','Bracket'],['list','Games & Map']].map(([v, label]) => (
          <button key={v} onClick={() => setView(v)} style={{
            fontFamily:'var(--mono)', fontSize:10, letterSpacing:'0.12em', textTransform:'uppercase',
            padding:'7px 16px', borderRadius:4, cursor:'pointer',
            border:`1px solid ${view === v ? 'var(--burnt)' : 'var(--border)'}`,
            background: view === v ? 'var(--burnt)' : 'transparent', color: view === v ? '#fff' : 'var(--mid)'
          }}>{label}</button>
        ))}
      </div>

      {view === 'tree' ? <BracketTree data={data} year={year} /> : <>

      {/* Week tabs */}
      <div style={{ display:'flex', gap:4, flexWrap:'wrap', marginBottom:16 }}>
        {WEEKS.map(w => {
          const hasGames = weeksWithGames.includes(w)
          return (
            <button key={w} onClick={() => hasGames && setSelectedWeek(w)} style={{
              fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.12em', textTransform:'uppercase',
              padding:'6px 14px', borderRadius:4, border:'1px solid var(--border)',
              background: selectedWeek === w ? 'var(--steel)' : 'transparent',
              color: selectedWeek === w ? '#fff' : hasGames ? 'var(--mid)' : 'rgba(15,13,11,0.2)',
              cursor: hasGames ? 'pointer' : 'default', transition:'all 0.15s',
              borderColor: selectedWeek === w ? 'var(--steel)' : 'var(--border)'
            }}>
              Wk {w}
            </button>
          )
        })}
        <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:6 }}>
          {gamesWithSite.length > 0 && (
            <button onClick={() => setShowMap(v => !v)} style={{
              fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.1em', textTransform:'uppercase',
              padding:'6px 14px', borderRadius:4, border:'1px solid var(--border)',
              background: showMap ? 'var(--burnt)' : 'transparent',
              color: showMap ? '#fff' : 'var(--mid)', cursor:'pointer', transition:'all 0.15s'
            }}>
              {showMap ? '▼ Hide Map' : '▲ Show Map'}
            </button>
          )}
        </div>
      </div>

      {/* Week label */}
      <div style={{ fontFamily:'var(--mono)', fontSize:10, color:'var(--mid)', letterSpacing:'0.12em', textTransform:'uppercase', marginBottom:16 }}>
        Week {selectedWeek} · {ROUND_NAMES[selectedWeek]}
        <span style={{ marginLeft:12, opacity:0.6 }}>{weekGames.length} game{weekGames.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Chapter filter (map and games) */}
      {weekChapters.length > 0 && (
        <div style={{ display:'flex', alignItems:'center', gap:4, flexWrap:'wrap', marginBottom:8 }}>
          <span style={{ fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.14em', textTransform:'uppercase', color:'var(--mid)', marginRight:4 }}>
            Chapters <span style={{ textTransform:'none', letterSpacing:0 }}>(pick one or more)</span>:
          </span>
          <button onClick={() => setPicked([])} style={chapterChip(!picked.length, 'var(--burnt)')}>All</button>
          {weekUnassigned > 0 && (
            <button onClick={() => toggleChapter('none')} style={chapterChip(picked.includes('none'), UNASSIGNED)}>Unassigned ({weekUnassigned})</button>
          )}
          {weekChapters.map(([c, n]) => (
            <button key={c} onClick={() => toggleChapter(c)}
                    style={{ ...chapterChip(picked.includes(c), colorFor(picked, c)), display:'inline-flex', alignItems:'center' }}>
              <span style={{ width:8, height:8, borderRadius:'50%', background:colorFor(picked, c), marginRight:5, boxShadow: picked.includes(c) ? '0 0 0 1px #fff' : 'none' }} />{c} ({n})
            </button>
          ))}
        </div>
      )}

      {/* Classification filter */}
      <div style={{ display:'flex', gap:4, flexWrap:'wrap', marginBottom:20 }}>
        <button onClick={() => setClassFilter('all')} style={{
          fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.08em',
          padding:'4px 10px', borderRadius:3, border:'1px solid var(--border)',
          background: classFilter === 'all' ? 'var(--ink)' : 'transparent',
          color: classFilter === 'all' ? 'var(--cream)' : 'var(--mid)', cursor:'pointer'
        }}>All</button>
        {CLASSIFICATIONS.filter(c => allGames.some(g => g.classification === c && g.week === selectedWeek)).map(cls => (
          <button key={cls} onClick={() => setClassFilter(cls)} style={{
            fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.08em',
            padding:'4px 10px', borderRadius:3, border:'1px solid var(--border)',
            background: classFilter === cls ? 'var(--steel)' : 'transparent',
            color: classFilter === cls ? '#fff' : 'var(--mid)', cursor:'pointer'
          }}>{cls}</button>
        ))}
      </div>

      {/* Map */}
      {showMap && (
        <div style={{ marginBottom:24, borderRadius:10, overflow:'hidden', border:'1px solid var(--border)', height:380 }}>
          {mapMarkers.length === 0 && gamesWithSite.length > 0 && (
            <div style={{ height:'100%', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--surface)' }}>
              <span style={{ fontFamily:'var(--mono)', fontSize:11, color:'var(--mid)' }}>These games' sites aren't on the map yet.</span>
            </div>
          )}
          {mapMarkers.length > 0 && (
            <GameMap markers={mapMarkers} />
          )}
          {gamesWithSite.length === 0 && (
            <div style={{ height:'100%', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--surface)' }}>
              <span style={{ fontFamily:'var(--mono)', fontSize:11, color:'var(--mid)', textAlign:'center', padding:'0 16px' }}>
                {data?.season?.status === 'in_progress'
                  ? 'Game sites appear here as they are announced, usually early in the week.'
                  : 'No location data for this week.'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Games grouped by classification */}
      {weekGames.length === 0 ? (
        <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:10, padding:'40px 28px', textAlign:'center', color:'var(--mid)' }}>
          <div style={{ fontFamily:"'Bebas Neue', sans-serif", fontSize:22, marginBottom:8, color:'var(--ink)' }}>No Games</div>
          <div style={{ fontSize:13 }}>No games found for Week {selectedWeek} in {year}{classFilter !== 'all' ? ` · ${classFilter}` : ''}.</div>
        </div>
      ) : (
        <div>
          {(classFilter === 'all' ? activeClasses : [classFilter]).map(cls => {
            const games = gamesByClass[cls] || []
            if (!games.length) return null
            return (
              <div key={cls} style={{ marginBottom:28 }}>
                <div style={{
                  display:'flex', alignItems:'center', gap:10, marginBottom:12,
                  paddingBottom:8, borderBottom:'1px dashed var(--border)'
                }}>
                  <span style={{
                    fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.1em',
                    background:'var(--steel)', color:'#fff', borderRadius:3, padding:'2px 8px'
                  }}>{cls}</span>
                  <span style={{ fontFamily:'var(--mono)', fontSize:9, color:'var(--mid)' }}>
                    {games.length} game{games.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(300px, 1fr))', gap:10 }}>
                  {games.map((game, i) => <GameCard key={i} game={game} inProgress={data?.season?.status === 'in_progress'} />)}
                </div>
              </div>
            )
          })}
        </div>
      )}
      </>}
    </div>
  )
}

function GameCard({ game, inProgress }) {
  const hasScore = game.score1 !== null && game.score2 !== null && game.score1 !== undefined
  const t1Wins = hasScore && game.score1 > game.score2
  const t2Wins = hasScore && game.score2 > game.score1

  return (
    <div style={{ background:'var(--surface)', border: hasChanges(game) ? `2px solid ${ALERT}` : '1px solid var(--border)', borderRadius:10, overflow:'hidden' }}>
      {hasChanges(game) && <div style={{ padding:'6px 12px', background:'rgba(198,40,40,0.08)', borderBottom:'1px solid rgba(198,40,40,0.25)' }}><ChangeBadge game={game} /><ChangeDetail game={game} /></div>}
      <div style={{ padding:'14px 16px' }}>
        <TeamRow name={game.team1} score={game.score1} isWinner={t1Wins} hasScore={hasScore} />
        <div style={{ height:1, background:'var(--border)', margin:'8px 0' }} />
        <TeamRow name={game.team2} score={game.score2} isWinner={t2Wins} hasScore={hasScore} />
      </div>

      {/* Location */}
      {(game.site || inProgress) && (
        <div style={{
          borderTop:'1px solid var(--border)', padding:'5px 12px',
          background:'rgba(15,13,11,0.015)',
          display:'flex', alignItems:'center', gap:6
        }}>
          <span style={{ fontSize:10 }}>📍</span>
          <span style={{ fontFamily:'var(--mono)', fontSize:9, color:'var(--mid)' }}>
            {game.site ? placeName(game) : 'Site TBD'}
            {inProgress && ` · ${game.date ? gameWhen(game) : 'Date TBD'}`}
          </span>
        </div>
      )}

      {/* Footer */}
      <div style={{
        borderTop:'1px solid var(--border)', padding:'5px 12px',
        display:'flex', justifyContent:'space-between', alignItems:'center',
        background:'rgba(15,13,11,0.02)'
      }}>
        <span style={{ fontFamily:'var(--mono)', fontSize:9, color: hasScore ? 'var(--sage)' : 'rgba(15,13,11,0.2)', letterSpacing:'0.1em' }}>
          {hasScore ? 'FINAL' : 'SCHEDULED'}
        </span>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          {hasScore && Math.abs((game.score1||0)-(game.score2||0)) > 0 && (
            <span style={{ fontFamily:'var(--mono)', fontSize:9, color:'var(--mid)' }}>
              +{Math.abs((game.score1||0)-(game.score2||0))}
            </span>
          )}
          <UilTag game={game} />
          {game.chapter && (
            <span style={{
              fontFamily:'var(--mono)', fontSize:9, letterSpacing:'0.1em',
              background:'rgba(44,74,110,0.1)', color:'var(--steel)',
              padding:'2px 7px', borderRadius:3, border:'1px solid rgba(44,74,110,0.2)'
            }}>{game.chapter}</span>
          )}
        </div>
      </div>
    </div>
  )
}

function TeamRow({ name, score, isWinner, hasScore }) {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
      <div style={{
        fontSize:12, color: isWinner ? 'var(--ink)' : hasScore ? 'var(--mid)' : 'var(--ink)',
        fontWeight: isWinner ? 600 : 400, flex:1, lineHeight:1.3
      }}>
        {isWinner && <span style={{ color:'var(--burnt)', marginRight:4, fontSize:10 }}>▲</span>}
        {name || '—'}
      </div>
      {score !== null && score !== undefined && (
        <div style={{
          fontFamily:"'Bebas Neue', sans-serif", fontSize:20,
          color: isWinner ? 'var(--burnt)' : 'var(--mid)',
          minWidth:28, textAlign:'right'
        }}>{score}</div>
      )}
    </div>
  )
}

// Leaflet map rendered imperatively to avoid SSR/CSR issues
export function GameMap({ markers }) {
  const mapRef = useRef(null)
  const leafletMap = useRef(null)
  const markersRef = useRef([])

  useEffect(() => {
    if (!mapRef.current) return
    // Dynamically import leaflet to avoid SSR issues
    import('leaflet').then(L => {
      // Fix default icon paths
      delete L.Icon.Default.prototype._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      })

      if (!leafletMap.current) {
        leafletMap.current = L.map(mapRef.current, { zoomControl: true }).setView([31.0, -99.0], 6)
        addBaseLayers(L, leafletMap.current)
      }

      // Clear old markers
      markersRef.current.forEach(m => m.remove())
      markersRef.current = []

      // Add new markers
      // games sharing a stadium: each popup names the others, so a pin tucked beside another isn't missed
      const atSpot = {}
      markers.forEach(m => { const k = `${m.lat.toFixed(4)},${m.lng.toFixed(4)}`; (atSpot[k] = atSpot[k] || []).push(m.game) })
      markers.forEach(({ lat, lng, game, stadium, color }) => {
        const others = (atSpot[`${lat.toFixed(4)},${lng.toFixed(4)}`] || []).filter(g => g !== game)
        const winner = game.score1 > game.score2 ? game.team1 : game.score2 > game.score1 ? game.team2 : null
        const mapsUrl = stadium?.map_link || `https://www.google.com/maps?q=${lat},${lng}`
        const popup = `
          <div style="font-family:monospace;font-size:12px;min-width:180px">
            <div style="font-weight:600;margin-bottom:4px">${game.classification}${game.round ? ` · ${game.round}` : ''}</div>
            <div>${game.team1} <strong>${game.score1 ?? ''}</strong></div>
            <div>${game.team2} <strong>${game.score2 ?? ''}</strong></div>
            ${placeName(game, stadium) ? `<div style="margin-top:6px;font-size:11px;color:#666">${placeName(game, stadium)}</div>` : ''}
            ${game.date ? `<div style="font-size:11px;color:#666">${gameWhen(game)}</div>` : ''}
            ${hasChanges(game) ? `<div style="margin-top:4px;font-size:11px;font-weight:700;color:${ALERT}">⚠ Changed: ${changeText(game)}</div>` : ''}
            ${game.chapter ? `<div style="margin-top:4px;font-size:11px">Chapter: <strong>${game.chapter}</strong>${game.uil_pick ? ' <span style="background:#FDD023;border:1px solid #111;border-radius:3px;padding:0 4px;font-size:9px;font-weight:700">UIL PICK</span>' : ''}</div>` : ''}
            ${others.length ? `<div style="margin-top:6px;padding-top:5px;border-top:1px dashed #ccc;font-size:11px;color:#461D7C"><strong>Also at this stadium:</strong>${others.map(o => `<div>${o.team1} v ${o.team2}${o.date ? ` · ${gameWhen(o)}` : ''}</div>`).join('')}</div>` : ''}
            ${winner ? `<div style="margin-top:4px;color:#461D7C;font-size:11px">▲ ${winner}</div>` : ''}
            <div style="margin-top:8px"><a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="font-size:11px;color:#1a73e8;text-decoration:none">📍 Open in Google Maps</a></div>
          </div>
        `
        // drawn dots (no image downloads): orange once a chapter is assigned, blue until then
        const marker = L.circleMarker([lat, lng], {
          radius: 7, weight: 2, color: '#fff', fillOpacity: 0.9,
          fillColor: color || colorFor([], game.chapter),
        }).addTo(leafletMap.current).bindPopup(popup)
        marker._home = L.latLng(lat, lng)
        markersRef.current.push(marker)
      })

      // Fit bounds to markers
      if (markers.length === 1) {
        // a single pin has no extent to fit; center on it at a regional zoom
        leafletMap.current.setView([markers[0].lat, markers[0].lng], 8)
      } else if (markers.length > 1) {
        const bounds = L.latLngBounds(markers.map(m => [m.lat, m.lng]))
        leafletMap.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 9 })
      }

      // Games at the same stadium (two at Bivins, two at Balmorhea) would hide one another:
      // they sit side by side so each one can be seen and clicked
      const map = leafletMap.current
      const spread = () => {
        const ms = markersRef.current
        const pts = ms.map(m => map.latLngToContainerPoint(m._home))
        const seen = new Set()
        ms.forEach((m, i) => {
          if (seen.has(i)) return
          // only games at the very same spot (one stadium hosting two games); merely
          // nearby pins are left where they are and come apart as you zoom in
          const group = [i]
          for (let j = i + 1; j < ms.length; j++)
            if (!seen.has(j) && pts[i].distanceTo(pts[j]) < 2) group.push(j)
          group.forEach(k => seen.add(k))
          if (group.length === 1) { m.setLatLng(m._home); return }
          const cx = pts[i].x, cy = pts[i].y
          // far enough apart that every pin shows in full (pins are 14px across)
          const r = group.length === 2 ? 9 : Math.min(8 + 2 * group.length, 18)
          group.forEach((k, n) => {
            const a = (2 * Math.PI * n) / group.length - Math.PI / 2
            ms[k].setLatLng(map.containerPointToLatLng(L.point(cx + r * Math.cos(a), cy + r * Math.sin(a))))
          })
        })
      }
      map.off('zoomend', map._spread)
      map._spread = spread
      map.on('zoomend', spread)
      spread()
    })

    return () => {
      // Don't destroy map on re-render, just update markers
    }
  }, [markers])

  useEffect(() => {
    return () => {
      if (leafletMap.current) {
        leafletMap.current.remove()
        leafletMap.current = null
      }
    }
  }, [])

  return <div ref={mapRef} style={{ height:'100%', width:'100%' }} />
}
