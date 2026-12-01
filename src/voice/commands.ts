import type { Chess, Move } from 'chess.js'

const files: Record<string, string> = {
  a: 'a',
  ay: 'a',
  b: 'b',
  be: 'b',
  bee: 'b',
  c: 'c',
  see: 'c',
  sea: 'c',
  d: 'd',
  dee: 'd',
  e: 'e',
  ee: 'e',
  f: 'f',
  eff: 'f',
  g: 'g',
  gee: 'g',
  h: 'h',
  aitch: 'h',
}
const ranks: Record<string, string> = {
  one: '1',
  won: '1',
  two: '2',
  to: '2',
  too: '2',
  three: '3',
  tree: '3',
  four: '4',
  for: '4',
  fore: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  ate: '8',
}
const pieces: Record<string, string> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
}
export const actions = [
  'confirm',
  'cancel',
  'undo',
  'repeat last move',
  'new game',
  'resign',
  'stop listening',
] as const
export type Action = (typeof actions)[number]
type Parsed =
  | { kind: 'action'; action: Action }
  | { kind: 'moves'; moves: Move[] }
  | { kind: 'promotion'; piece: string }
  | { kind: 'invalid' }

export function normalize(text: string) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\bnight\b/g, 'knight')
    .trim()
    .split(/\s+/)
  const normalized: string[] = []
  for (let i = 0; i < words.length; i++) {
    const next = words[i + 1]
    const rank = ranks[next] ?? (/^[1-8]$/.test(next ?? '') ? next : '')
    if (files[words[i]] && rank) {
      normalized.push(files[words[i]] + rank)
      i++
    } else normalized.push(words[i])
  }
  return normalized
    .join(' ')
    .replace(/\bking side\b/g, 'kingside')
    .replace(/\bqueen side\b/g, 'queenside')
}

export function parseCommand(game: Chess, text: string): Parsed {
  const cmd = normalize(text)
  const action = actions.find((a) => a === cmd)
  if (action) return { kind: 'action', action }
  const promote = /^promote (?:to )?(queen|rook|bishop|knight)$/.exec(cmd)
  if (promote) return { kind: 'promotion', piece: pieces[promote[1]] }
  const legal = game.moves({ verbose: true })
  let moves: Move[]
  if (cmd === 'castle kingside' || cmd === 'castle queenside') {
    moves = legal.filter((m) =>
      cmd === 'castle kingside' ? m.isKingsideCastle() : m.isQueensideCastle()
    )
  } else {
    const match =
      /^(?:move )?(?:(pawn|knight|bishop|rook|queen|king) )?(?:(?:from )?([a-h][1-8]) )?(?:(to|takes|captures) )?([a-h][1-8])$/.exec(
        cmd
      )
    if (!match) return { kind: 'invalid' }
    const [, piece, from, verb, to] = match
    moves = legal.filter(
      (m) =>
        m.to === to &&
        (!from || m.from === from) &&
        (!piece || m.piece === pieces[piece]) &&
        (!['takes', 'captures'].includes(verb) ||
          m.isCapture() ||
          m.isEnPassant())
    )
  }
  return moves.length ? { kind: 'moves', moves } : { kind: 'invalid' }
}
