// Rounds not played yet in a season still in progress: cards that go week by week show every
// round, with the later ones as placeholders that fill in on their own as games come in.
export const ALL_WEEKS = [1, 2, 3, 4, 5, 6]
export const UPCOMING_TIP = 'Not played yet; fills in automatically as games come in'

// the rounds a card should list: every round while the season is being played (later ones as
// placeholders), otherwise just the rounds that have games
export function roundsToShow(present, inProgress) {
  return inProgress ? ALL_WEEKS : [...present].sort((a, b) => a - b)
}
export const isInProgress = data => data?.season?.status === 'in_progress'

// a round button that can't be picked yet
export const upcomingBtn = base => ({ ...base, borderStyle: 'dashed', background: 'transparent', color: 'var(--mid)', opacity: 0.55, cursor: 'default' })
// a table cell (or header) for a round not played yet
export const upcomingCell = { color: 'var(--mid)', opacity: 0.6, fontStyle: 'italic', fontFamily: 'var(--mono)', fontSize: 10,
  background: 'repeating-linear-gradient(135deg, transparent 0 6px, rgba(15,13,11,0.035) 6px 12px)' }
export const UPCOMING = 'upcoming'

// The round being played now: the earliest week that still has an unplayed game (so the 1A finals,
// set early in week 6, don't pull a page past the semifinals). Picks the latest of `weeks` at or
// before it, or the last of `weeks` once everything is played.
export function currentWeek(games = [], weeks = null) {
  const all = weeks || [...new Set(games.map(g => g.week))].sort((a, b) => a - b)
  if (!all.length) return null
  const open = games.filter(g => g.score1 == null && g.score2 == null && !g.winner).map(g => g.week)
  if (!open.length) return all[all.length - 1]
  const cur = Math.min(...open)
  const before = all.filter(w => w <= cur)
  return before.length ? before[before.length - 1] : all[0]
}
