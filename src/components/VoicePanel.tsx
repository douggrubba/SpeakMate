import { AudioLines, Mic, MicOff, MessageSquareText } from 'lucide-react'
import { Button } from './ui/button'
import type { MicState } from '../voice/controller'

const bars = Array.from({ length: 87 }, (_, i) => {
  const x = i / 86
  const envelope =
    Math.sin(x * Math.PI) * (0.28 + 0.72 * Math.abs(Math.sin(x * 12 - 0.2)))
  return (
    3 +
    56 *
      envelope *
      (0.3 + 0.7 * Math.abs(Math.sin(i * 2.47) * Math.cos(i * 0.17)))
  )
})
type Props = {
  state: MicState
  enabled: boolean
  waiting: boolean
  transcript: string
  detail: string
  toggle: () => void
}
export function VoicePanel({
  state,
  enabled,
  waiting,
  transcript,
  detail,
  toggle,
}: Props) {
  const label =
    waiting && state === 'Listening' ? 'Awaiting confirmation' : state
  const setupLabels: Partial<Record<MicState, string>> = {
    'English pack needed': 'Install English speech pack',
    'On-device speech ready': 'Use on-device speech',
    'Installing English pack': 'Cancel setup',
  }
  return (
    <section className="panel voice-panel" aria-label="Voice control">
      <div className="card-heading">
        <div className="row gap-2.5">
          <AudioLines className="accent" />
          <h2>Voice control</h2>
        </div>
        <span role="status" className={'mic-status ' + (enabled ? 'on' : '')}>
          <i />
          {label}
        </span>
      </div>
      <div className="voice-interior">
        <div className="wave-box" aria-hidden="true">
          <div className="wave-lines">
            {bars.map((h, i) => (
              <b key={i} style={{ height: h }} />
            ))}
          </div>
          <span className="mic-orb">
            <Mic size={30} strokeWidth={1.65} />
          </span>
        </div>
        <Button variant="primary" onClick={toggle} className="start-mic">
          {enabled ? <MicOff /> : <Mic />}
          {setupLabels[state] ??
            (enabled ? 'Stop listening' : 'Start listening')}
        </Button>
        {detail && (
          <p className="voice-detail" role="status">
            {detail}
          </p>
        )}
        <div className="transcript">
          <div className="meta row gap-2">
            <MessageSquareText size={14} />
            Last command
          </div>
          <p>{transcript ? '“' + transcript + '”' : 'No command heard yet'}</p>
        </div>
      </div>
    </section>
  )
}
