import { Chess, type Color, type Move, type Square } from 'chess.js'
import { describe, names, practiceReply, result, undoTurn } from './practice'
import { normalize, parseCommand } from '../voice/commands'
type Pending =
  | { kind: 'move'; move: Move }
  | { kind: 'choice'; moves: Move[] }
  | { kind: 'action'; action: 'new game' | 'resign' }
  | null

export class Session {
  pending: Pending = null
  constructor(
    public game: Chess,
    public player: Color,
    public resigned = false
  ) {}
  get outcome() {
    return result(this.game, this.resigned, this.player)
  }
  newGame(player: Color) {
    this.game = new Chess()
    this.player = player
    this.resigned = false
    this.pending = null
    return this.reply('New game.')
  }
  private reply(prefix: string) {
    const reply =
      !this.outcome &&
      this.game.turn() !== this.player &&
      practiceReply(this.game)
    if (reply) {
      this.game.move(reply)
      prefix += ' Computer plays ' + describe(reply) + '.'
    }
    return (
      prefix +
      ' ' +
      (this.outcome ||
        (this.game.inCheck() ? 'Check. Your turn.' : 'Your turn.'))
    )
  }
  private commit(move: Move) {
    this.pending = null
    const legal = this.game
      .moves({ verbose: true })
      .find((m) => m.lan === move.lan)
    if (this.outcome || this.game.turn() !== this.player || !legal)
      return 'That move is no longer legal.'
    this.game.move(legal)
    return this.reply(describe(legal) + '.')
  }
  propose(moves: Move[], confirm: boolean): string {
    if (moves.length !== 1) {
      this.pending = { kind: 'choice', moves }
      const origins = [...new Set(moves.map((m) => m.from.toUpperCase()))]
      return origins.length > 1
        ? 'Which starting square? ' + origins.join(' or ') + '?'
        : 'Promote to queen, rook, bishop, or knight?'
    }
    if (!confirm) return this.commit(moves[0])
    this.pending = { kind: 'move', move: moves[0] }
    return describe(moves[0]) + '. Confirm?'
  }
  command(text: string, confirm: boolean): string {
    const parsed = parseCommand(this.game, text)
    if (parsed.kind === 'action') {
      switch (parsed.action) {
        case 'confirm': {
          const pending = this.pending
          if (pending?.kind === 'move') return this.commit(pending.move)
          if (pending?.kind === 'action') {
            this.pending = null
            if (pending.action === 'new game') return this.newGame(this.player)
            this.resigned = true
            return this.outcome
          }
          return 'There is nothing to confirm.'
        }
        case 'cancel':
          this.pending = null
          return 'Cancelled.'
        case 'resign':
        case 'new game':
          if (parsed.action === 'resign' && this.outcome) return this.outcome
          this.pending = { kind: 'action', action: parsed.action }
          return (
            (parsed.action === 'resign'
              ? 'Resign this game'
              : 'Start a new game') + '. Confirm?'
          )
        case 'undo': {
          this.pending = null
          if (!undoTurn(this.game, this.player))
            return 'There is no turn to undo.'
          this.resigned = false
          return 'Turn undone. Your turn.'
        }
        case 'repeat last move': {
          const last = this.game.history({ verbose: true }).at(-1)
          return last ? describe(last) + '.' : 'No moves yet.'
        }
        case 'stop listening':
          return 'Microphone off.'
      }
    }
    if (this.outcome) return this.outcome + '. Say new game to start again.'
    if (this.pending?.kind === 'choice') {
      const square = normalize(text).replace(/^from /, '') as Square
      const choices = this.pending.moves
      const matches = choices.filter((m) =>
        parsed.kind === 'promotion'
          ? m.promotion === parsed.piece
          : m.from === square
      )
      if (matches.length) return this.propose(matches, confirm)
      return 'Choose a listed starting square or promotion, or say cancel.'
    }
    if (this.pending) return 'Say confirm or cancel.'
    if (parsed.kind === 'moves') return this.propose(parsed.moves, confirm)
    return 'No matching legal move. Try a piece and destination, or the starting and ending squares.'
  }
  get choices() {
    if (this.pending?.kind !== 'choice') return []
    const origins = [
      ...new Set(this.pending.moves.map((m) => m.from.toUpperCase())),
    ]
    return origins.length > 1
      ? origins
      : this.pending.moves.map(
          (m) => 'Promote to ' + names[m.promotion!].toLowerCase()
        )
  }
}
