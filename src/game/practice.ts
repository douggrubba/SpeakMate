import { Chess, type Color, type Move } from 'chess.js'

export const names = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
}

export function describe(move: Move) {
  if (move.isKingsideCastle()) return 'Castle kingside'
  if (move.isQueensideCastle()) return 'Castle queenside'
  return (
    names[move.piece] +
    (move.isCapture() || move.isEnPassant() ? ' takes ' : ' to ') +
    move.to.toUpperCase() +
    (move.promotion
      ? ', promoting to ' + names[move.promotion].toLowerCase()
      : '')
  )
}

export function result(game: Chess, resigned: boolean, player: Color) {
  if (resigned) return 'You resigned'
  if (game.isCheckmate())
    return (
      'Checkmate. ' + (game.turn() === player ? 'Computer wins.' : 'You win.')
    )
  if (game.isStalemate()) return 'Draw by stalemate'
  if (game.isThreefoldRepetition()) return 'Draw by repetition'
  if (game.isInsufficientMaterial()) return 'Draw by insufficient material'
  if (game.isDraw()) return 'Draw by the fifty-move rule'
  return ''
}

// A deterministic legal reply makes the voice round trip repeatable on a device.
export function practiceReply(game: Chess) {
  const legal = game.moves({ verbose: true })
  const choices =
    game.turn() === 'b'
      ? ['e5', 'Nc6', 'Nf6', 'Bc5', 'd6']
      : ['e4', 'Nf3', 'Bc4', 'Nc3', 'd3']
  return (
    choices.map((san) => legal.find((m) => m.san === san)).find(Boolean) ??
    legal.find((m) => m.isCapture()) ??
    legal[0]
  )
}

export function undoTurn(game: Chess, player: Color) {
  if (!game.history({ verbose: true }).some((m) => m.color === player))
    return false
  game.undo()
  if (game.turn() !== player) game.undo()
  return true
}
