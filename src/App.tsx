import { useEffect, useRef, useState } from 'react'
import {
  AudioLines,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  Flag,
  FlipVertical2,
  History,
  Infinity as InfinityIcon,
  Keyboard,
  ListOrdered,
  Mic,
  Moon,
  Plus,
  Settings2,
  Sun,
  Undo2,
  UserRound,
  X,
} from 'lucide-react'
import type { Color, Square } from 'chess.js'
import { Board, Piece } from './components/Board'
import { VoicePanel } from './components/VoicePanel'
import { Modal } from './components/ui/dialog'
import { Button } from './components/ui/button'
import { Session } from './game/session'
import { loadGame, save, settings } from './game/storage'
import { VoiceController, recognizer, type MicState } from './voice/controller'
import './style.css'

const examples = [
  ['Move a piece', 'Knight to F three'],
  ['Use coordinates', 'Move E two to E four'],
  ['Capture', 'Bishop takes C six'],
  ['Castle', 'Castle kingside'],
  ['Promote', 'Promote to queen'],
  ['Accept or discard', 'Confirm / Cancel'],
  ['Game controls', 'Undo / Repeat last move'],
  ['Manage a game', 'New game / Resign'],
  ['Microphone', 'Stop listening'],
]
export default function App() {
  const [session] = useState(() => {
    const s = loadGame()
    return new Session(s.game, s.player, s.resigned)
  })
  const [, refresh] = useState(0)
  const [prefs, setPrefs] = useState(settings)
  const [mic, setMic] = useState<MicState>(() =>
    recognizer() ? 'Microphone off' : 'Recognition unavailable'
  )
  const [detail, setDetail] = useState('')
  const [heard, setHeard] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState<Square | null>(null)
  const [modal, setModal] = useState<
    'guide' | 'settings' | 'new' | 'resign' | null
  >(null)
  const [color, setColor] = useState<Color | 'random'>(session.player)
  const [flipped, setFlipped] = useState(session.player === 'b')
  const [historyOpen, setHistoryOpen] = useState(true)
  const [storageError, setStorageError] = useState(false)
  const commandRef = useRef<(s: string) => string>(() => '')
  const [voice] = useState(
    () =>
      new VoiceController(
        (s, d) => {
          setMic(s)
          setDetail(d ?? '')
        },
        (s) => commandRef.current(s)
      )
  )
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.dark ? 'dark' : 'light'
    save('settings', prefs)
  }, [prefs])
  useEffect(() => {
    const hide = () => voice.visibilityChanged(document.hidden)
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      voice.stop()
    }
  }, [voice])
  function update(message: string) {
    refresh((n) => n + 1)
    setSelected(null)
    setNotice(message)
    setStorageError(
      !save('game.v1', {
        moves: session.game.history(),
        player: session.player,
        resigned: session.resigned,
      })
    )
    return message
  }
  function command(text: string) {
    return update(session.command(text, prefs.confirm))
  }
  commandRef.current = (text) => {
    setHeard(text)
    if (text.toLowerCase().replace(/[.!?]/g, '').trim() === 'stop listening') {
      voice.stop()
      return ''
    }
    return command(text)
  }
  function open(which: typeof modal) {
    voice.stop()
    setModal(which)
  }
  function select(square: Square) {
    if (session.outcome || session.pending) return
    const p = session.game.get(square)
    if (p?.color === session.player) {
      setSelected(square === selected ? null : square)
      return
    }
    if (!selected) return
    const moves = session.game
      .moves({ square: selected, verbose: true })
      .filter((m) => m.to === square)
    if (moves.length) {
      if (voice.enabled) voice.stop()
      update(session.propose(moves, false))
    } else setNotice('Choose a highlighted destination.')
  }
  function exportPgn() {
    session.game.setHeader(
      'White',
      session.player === 'w' ? 'Player' : 'Practice computer'
    )
    session.game.setHeader(
      'Black',
      session.player === 'b' ? 'Player' : 'Practice computer'
    )
    session.game.setHeader(
      'Result',
      session.resigned
        ? session.player === 'w'
          ? '0-1'
          : '1-0'
        : session.game.isCheckmate()
          ? session.game.turn() === 'w'
            ? '0-1'
            : '1-0'
          : session.game.isDraw()
            ? '1/2-1/2'
            : '*'
    )
    const url = URL.createObjectURL(
      new Blob([session.game.pgn()], { type: 'application/x-chess-pgn' })
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'speakmate.pgn'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
  const game = session.game
  const moves = game.history()
  const playerWhite = session.player === 'w'
  const toggleMic = () => {
    if (mic === 'English pack needed' || mic === 'On-device speech ready') {
      void voice.startOnDevice(mic === 'English pack needed')
    } else if (voice.enabled || mic === 'Installing English pack') voice.stop()
    else voice.start()
  }
  const turn = session.outcome || (game.inCheck() ? 'In check' : 'Your turn')
  const pending = session.pending
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="./" aria-label="SpeakMate home">
            <span className="brand-mark">
              <Piece code="wn" />
            </span>
            SpeakMate
          </a>
          <div className="header-tools">
            <Button
              variant="ghost"
              onClick={() => open('guide')}
              aria-label="Voice guide"
            >
              <BookOpen />
              <span>Voice guide</span>
            </Button>
            <span className="divider" />
            <Button
              variant="icon"
              aria-label={prefs.dark ? 'Use light theme' : 'Use dark theme'}
              onClick={() => setPrefs({ ...prefs, dark: !prefs.dark })}
            >
              {prefs.dark ? <Sun /> : <Moon />}
            </Button>
            <Button
              variant="icon"
              aria-label="Settings"
              onClick={() => open('settings')}
            >
              <Settings2 />
            </Button>
          </div>
        </div>
      </header>
      <main>
        <div className="intro">
          <div>
            <div className="title-row">
              <h1>Game room</h1>
              <span className="untimed">
                <InfinityIcon size={15} /> Untimed
              </span>
            </div>
            <p>Play by voice or select a piece on the board.</p>
          </div>
          <Button className="new-game" onClick={() => open('new')}>
            <Plus />
            New game
          </Button>
        </div>
        <div className="layout">
          <section className="game-panel" aria-label="Practice game">
            <div className="player-row">
              <div className="avatar computer">
                <Cpu size={21} />
              </div>
              <div>
                <strong>Practice computer</strong>
                <small>{playerWhite ? 'Black' : 'White'} pieces</small>
              </div>
              <span className="side-label">
                <span
                  className={'side-dot ' + (playerWhite ? 'black' : 'white')}
                />
                Computer
              </span>
            </div>
            <Board
              game={game}
              selected={selected}
              select={select}
              flipped={flipped}
            />
            <div className="player-row bottom">
              <div className="avatar human">
                <UserRound size={21} />
              </div>
              <div>
                <strong>You</strong>
                <small>{playerWhite ? 'White' : 'Black'} pieces</small>
              </div>
              <span className="turn-pill" role="status">
                <i />
                {turn}
              </span>
            </div>
            <div className="board-tools">
              <Button
                variant="ghost"
                disabled={!moves.length}
                onClick={() => {
                  voice.stop()
                  command('undo')
                }}
              >
                <Undo2 />
                Undo
              </Button>
              <Button variant="ghost" onClick={() => setFlipped(!flipped)}>
                <FlipVertical2 />
                Flip board
              </Button>
              <Button
                variant="ghost"
                className="resign"
                disabled={!!session.outcome}
                onClick={() => open('resign')}
              >
                <Flag />
                Resign
              </Button>
            </div>
          </section>
          <aside>
            <VoicePanel
              state={mic}
              enabled={voice.enabled}
              waiting={pending?.kind === 'move' || pending?.kind === 'action'}
              transcript={heard}
              detail={detail}
              toggle={toggleMic}
            />
            {(pending || notice) && (
              <div className="feedback" role="status">
                <span>{notice}</span>
                {pending ? (
                  <div className="row flex-wrap gap-2 mt-2">
                    {(pending.kind === 'choice'
                      ? session.choices
                      : ['Confirm']
                    ).map((c) => (
                      <Button
                        key={c}
                        onClick={() => {
                          voice.stop()
                          command(c)
                        }}
                      >
                        {c}
                      </Button>
                    ))}
                    <Button
                      onClick={() => {
                        voice.stop()
                        command('cancel')
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <button
                    aria-label="Dismiss feedback"
                    onClick={() => setNotice('')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            )}
            <section className="panel history-panel">
              <button
                className="card-heading disclosure"
                aria-expanded={historyOpen}
                onClick={() => setHistoryOpen(!historyOpen)}
              >
                <span className="row gap-2.5">
                  <History size={20} />
                  <span className="h2">Move history</span>
                </span>
                <span className="row gap-2">
                  <span className="count">{moves.length}</span>
                  <ChevronDown
                    size={16}
                    style={{
                      transform: historyOpen ? 'none' : 'rotate(-90deg)',
                    }}
                  />
                </span>
              </button>
              {historyOpen && (
                <div>
                  {moves.length ? (
                    <>
                      <div className="history-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>White</th>
                              <th>Black</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Array.from(
                              { length: Math.ceil(moves.length / 2) },
                              (_, i) => (
                                <tr key={i}>
                                  <td>{i + 1}</td>
                                  <td>{moves[i * 2]}</td>
                                  <td>{moves[i * 2 + 1] ?? '—'}</td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                      <Button
                        variant="ghost"
                        className="export"
                        onClick={exportPgn}
                      >
                        <Download />
                        Export PGN
                      </Button>
                    </>
                  ) : (
                    <div className="empty-history">
                      <span className="history-symbol">
                        <ListOrdered size={23} />
                      </span>
                      <strong>No moves yet</strong>
                      <p>Your moves will appear here.</p>
                    </div>
                  )}
                </div>
              )}
            </section>
            <section className="examples">
              <div className="card-heading">
                <span className="row gap-2.5">
                  <Mic size={18} />
                  <h2>Try saying</h2>
                </span>
                <button
                  aria-label="View all voice commands"
                  onClick={() => open('guide')}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
              <div className="examples-list">
                <span>“E four”</span>
                <span>“Knight to F three”</span>
                <span>“Undo”</span>
              </div>
            </section>
            {storageError && (
              <p role="status">Local saving is unavailable in this browser.</p>
            )}
          </aside>
        </div>
      </main>
      {modal && (
        <Modal
          title={
            {
              guide: 'Voice guide',
              settings: 'Settings',
              new: 'New game',
              resign: 'Resign game?',
            }[modal]
          }
          close={() => setModal(null)}
        >
          {modal === 'guide' && (
            <>
              <p>
                Start listening, say a legal move, then say “Confirm” when
                SpeakMate reads it back.
              </p>
              <div className="guide-list">
                {examples.map(([a, b]) => (
                  <div key={a}>
                    <span>{a}</span>
                    <strong>{b}</strong>
                  </div>
                ))}
              </div>
              <p className="guide-foot">
                <Keyboard size={18} />
                With Apple Voice Control, say “Tap E2” and “Tap E4”.
              </p>
            </>
          )}
          {modal === 'settings' && (
            <>
              <label className="setting">
                <span>
                  <strong>Confirm voice moves</strong>
                  <small>Ask before playing a spoken move.</small>
                </span>
                <input
                  type="checkbox"
                  checked={prefs.confirm}
                  onChange={(e) => {
                    setPrefs({ ...prefs, confirm: e.target.checked })
                  }}
                />
              </label>
              <label className="setting">
                <span>
                  <strong>Dark theme</strong>
                  <small>Use a dark game room.</small>
                </span>
                <input
                  type="checkbox"
                  checked={prefs.dark}
                  onChange={(e) =>
                    setPrefs({ ...prefs, dark: e.target.checked })
                  }
                />
              </label>
              <p className="info-note">
                <AudioLines size={18} />
                This voice prototype uses a simple practice opponent for
                repeatable iPhone testing.
              </p>
            </>
          )}
          {modal === 'new' && (
            <>
              <p>Start a fresh practice game against the computer.</p>
              <fieldset>
                <legend>Play as</legend>
                <div className="color-options">
                  {(['w', 'b', 'random'] as const).map((c) => (
                    <button
                      aria-pressed={color === c}
                      className={color === c ? 'active' : ''}
                      onClick={() => setColor(c)}
                      key={c}
                    >
                      {c === 'w' ? 'White' : c === 'b' ? 'Black' : 'Random'}
                    </button>
                  ))}
                </div>
              </fieldset>
              <Button
                variant="primary"
                className="wide"
                onClick={() => {
                  const side =
                    color === 'random'
                      ? Math.random() < 0.5
                        ? 'w'
                        : 'b'
                      : color
                  setFlipped(side === 'b')
                  setHeard('')
                  update(session.newGame(side))
                  setModal(null)
                }}
              >
                Start game
              </Button>
            </>
          )}
          {modal === 'resign' && (
            <>
              <p>This will end your current practice game.</p>
              <div className="row justify-end gap-2">
                <Button onClick={() => setModal(null)}>Cancel</Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    session.command('resign', true)
                    command('confirm')
                    setModal(null)
                  }}
                >
                  Resign game
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
