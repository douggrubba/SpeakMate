import type { Chess, Square } from 'chess.js'
import { names } from '../game/practice'
export function Piece({ code }: { code: string }) {
  return (
    <svg className="piece" viewBox="0 0 40 40" aria-hidden="true">
      <use href={'/pieces.svg#' + code} />
    </svg>
  )
}
export function Board({
  game,
  flipped,
  select,
  selected,
}: {
  game: Chess
  flipped: boolean
  select: (square: Square) => void
  selected: Square | null
}) {
  const files = [...(flipped ? 'hgfedcba' : 'abcdefgh')]
  const ranks = [...(flipped ? '12345678' : '87654321')]
  const last = game.history({ verbose: true }).at(-1)
  const legal = selected
    ? game.moves({ square: selected, verbose: true }).map((m) => m.to)
    : []
  return (
    <div className="board" role="group" aria-label="Chessboard">
      {ranks.flatMap((rank, r) =>
        files.map((file, c) => {
          const square = (file + rank) as Square
          const piece = game.get(square)
          const dark = (r + c) % 2 === 1
          const hint = legal.includes(square)
          return (
            <button
              key={square}
              className={[
                'square',
                dark ? 'dark-square' : 'light-square',
                selected === square ? 'selected' : '',
                last && [last.from, last.to].includes(square) ? 'last' : '',
                hint ? 'legal' : '',
              ].join(' ')}
              aria-label={square.toUpperCase()}
              aria-pressed={selected === square}
              aria-description={
                (piece
                  ? (piece.color === 'w' ? 'White ' : 'Black ') +
                    names[piece.type]
                  : 'Empty') + (hint ? ', legal destination' : '')
              }
              onClick={() => select(square)}
            >
              {c === 0 && (
                <span className="rank" aria-hidden="true">
                  {rank}
                </span>
              )}
              {r === 7 && (
                <span className="file" aria-hidden="true">
                  {file}
                </span>
              )}
              {piece && <Piece code={piece.color + piece.type} />}
              {hint && (
                <span className={piece ? 'capture-marker' : 'move-marker'} />
              )}
            </button>
          )
        })
      )}
    </div>
  )
}
