import { describe, it, expect } from 'vitest'
import { Chess } from 'chess.js'
import { normalize, parseCommand } from './commands'
import { Session } from '../game/session'
import { result, undoTurn } from '../game/practice'

describe('spoken chess', () => {
  it.each([
    ['E four', 'e4'],
    ['  EE   for! ', 'e4'],
    ['bee too', 'b2'],
    ['see six', 'c6'],
    ['move E two to E four', 'move e2 to e4'],
    ['night to eff three', 'knight to f3'],
    ['Ate', 'ate'],
    ['H eight', 'h8'],
  ])('normalizes %s', (input, expected) =>
    expect(normalize(input)).toBe(expected)
  )
  it.each([
    'e4',
    'E four',
    'Pawn to E four',
    'Move E two to E four',
    'Knight to F three',
  ])('resolves %s from legal moves', (text) => {
    const r = parseCommand(new Chess(), text)
    expect(r.kind === 'moves' && r.moves.length).toBe(1)
  })
  it.each([
    'pawn to E five',
    'Knight to D one',
    'E two to E five',
    'bishop takes e four',
    'E four and resign',
    'E four or D four',
  ])('rejects %s', (text) => {
    expect(parseCommand(new Chess(), text).kind).toBe('invalid')
  })
  it('requires a unique origin before accepting a knight move', () => {
    const s = new Session(new Chess('4k3/8/8/8/8/8/3N3N/4K3 w - - 0 1'), 'w')
    expect(s.command('knight to f three', true)).toContain('D2 or H2')
    s.command('confirm', true)
    s.command('E four', true)
    expect(s.game.history()).toEqual([])
    expect(s.command('from dee two', true)).toContain('Confirm?')
    s.command('confirm', true)
    expect(s.game.history({ verbose: true })[0].from).toBe('d2')
  })
  it('matches actual captures', () => {
    const g = new Chess('4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1')
    const r = parseCommand(g, 'bishop takes see six')
    expect(r.kind === 'moves' && r.moves[0].captured).toBe('n')
    expect(parseCommand(g, 'bishop takes a four').kind).toBe('invalid')
  })
  it.each([
    ['castle king side', 'O-O'],
    ['castle queenside', 'O-O-O'],
  ])('matches %s', (text, san) => {
    const r = parseCommand(
      new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'),
      text
    )
    expect(r.kind === 'moves' && r.moves[0].san).toBe(san)
  })
  it('recognizes en passant as a capture', () => {
    const g = new Chess()
    for (const san of ['e4', 'a6', 'e5', 'd5']) g.move(san)
    const r = parseCommand(g, 'pawn takes D six')
    expect(r.kind === 'moves' && r.moves[0].isEnPassant()).toBe(true)
  })
  it('holds promotion until a piece is selected and confirmed', () => {
    const s = new Session(new Chess('7k/P7/8/8/8/8/8/4K3 w - - 0 1'), 'w')
    expect(s.command('A eight', true)).toContain('Promote')
    expect(s.game.history()).toHaveLength(0)
    expect(s.command('promote to queen', true)).toContain('Confirm')
    s.command('confirm', true)
    expect(s.game.get('a8')?.type).toBe('q')
  })
})
describe('turn lifecycle', () => {
  const start = () => new Session(new Chess(), 'w')
  it('cancels without changing a position', () => {
    const s = start()
    s.command('E four', true)
    s.command('cancel', true)
    s.command('confirm', true)
    expect(s.game.history()).toEqual([])
  })
  it('only commits once and undoes the complete turn', () => {
    const s = start()
    s.command('E four', true)
    expect(s.game.history()).toHaveLength(0)
    s.command('confirm', true)
    s.command('confirm', true)
    expect(s.game.history()).toEqual(['e4', 'e5'])
    expect(s.command('repeat last move', true)).toBe('Pawn to E5.')
    s.command('undo', true)
    expect(s.game.fen()).toBe(new Chess().fen())
  })
  it('supports disabled confirmation', () => {
    const s = start()
    s.command('knight to F three', false)
    expect(s.game.history()[0]).toBe('Nf3')
  })
  it('retains the computer opening when undoing as Black', () => {
    const s = start()
    s.newGame('b')
    expect(undoTurn(s.game, 'b')).toBe(false)
    s.command('e five', false)
    s.command('undo', false)
    expect(s.game.history()).toEqual(['e4'])
    expect(s.game.turn()).toBe('b')
  })
  it('confirms restart and resignation even with move confirmation off', () => {
    const s = start()
    s.command('E four', false)
    s.command('resign', false)
    expect(s.resigned).toBe(false)
    s.command('confirm', false)
    expect(s.outcome).toBe('You resigned')
    s.command('new game', false)
    s.command('cancel', false)
    expect(s.resigned).toBe(true)
    s.command('new game', false)
    s.command('confirm', false)
    expect(s.game.history()).toEqual([])
    expect(s.resigned).toBe(false)
  })
  it.each([
    ['7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', 'Checkmate'],
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'stalemate'],
    ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'insufficient material'],
    ['4k3/8/8/8/8/8/8/R3K3 w - - 100 80', 'fifty-move'],
  ])('detects terminal position %s', (fen, expected) => {
    const s = new Session(new Chess(fen), 'w')
    expect(s.outcome).toContain(expected)
    s.command('e four', false)
    expect(s.game.fen()).toBe(fen)
  })
  it('detects threefold repetition', () => {
    const g = new Chess()
    for (const m of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'])
      g.move(m)
    expect(result(g, false, 'w')).toBe('Draw by repetition')
  })
})
