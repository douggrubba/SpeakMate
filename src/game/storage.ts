import { Chess, type Color } from 'chess.js'
type Save = { moves: string[]; player: Color; resigned: boolean }
export function loadGame() {
  const game = new Chess()
  try {
    const s: Save = JSON.parse(
      localStorage.getItem('speakmate.game.v1') ?? 'null'
    )
    if (s && Array.isArray(s.moves) && ['w', 'b'].includes(s.player)) {
      for (const san of s.moves) game.move(san)
      return { game, player: s.player, resigned: s.resigned === true }
    }
  } catch {
    /* Storage can be denied or contain an incomplete game. */
  }
  return { game: new Chess(), player: 'w' as Color, resigned: false }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('speakmate.' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function settings() {
  try {
    const s = JSON.parse(localStorage.getItem('speakmate.settings') ?? '{}')
    return { dark: s?.dark === true, confirm: s?.confirm !== false }
  } catch {
    return { dark: false, confirm: true }
  }
}
