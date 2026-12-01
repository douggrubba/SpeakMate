import { recognitionAccessHelp } from './access'
import { speak } from './synthesis'

export type MicState =
  | 'Microphone off'
  | 'Starting microphone'
  | 'Listening'
  | 'Processing'
  | 'Speaking'
  | 'Paused'
  | 'Reconnecting'
  | 'Microphone disabled'
  | 'Recognition unavailable'
  | 'Recognition blocked'
export const recognizer = () =>
  window.SpeechRecognition ?? window.webkitSpeechRecognition
const errors: Record<string, string> = {
  'service-not-allowed':
    'Speech recognition is disabled for this browser or installation.',
  'audio-capture':
    'The microphone is unavailable. Check the audio input and try again.',
  network:
    'The speech service could not connect. Check your connection or use the board.',
  'language-not-supported':
    'English speech recognition is unavailable on this device.',
}

export class VoiceController {
  enabled = false
  private generation = 0
  private recognition?: SpeechRecognition
  private stopSpeech?: () => void
  private timer?: ReturnType<typeof setTimeout>
  private paused = false
  private failures = 0
  constructor(
    private state: (state: MicState, detail?: string) => void,
    private command: (text: string) => string
  ) {}
  stop = () => {
    this.enabled = false
    this.paused = false
    this.generation++
    clearTimeout(this.timer)
    this.recognition?.abort()
    this.recognition = undefined
    this.stopSpeech?.()
    this.stopSpeech = undefined
    this.state('Microphone off')
  }
  start = () => {
    this.stop()
    if (!recognizer()) {
      this.state(
        'Recognition unavailable',
        'Use the board or Apple Voice Control to select squares.'
      )
      return
    }
    this.enabled = true
    this.failures = 0
    this.listen(true)
  }
  visibilityChanged(hidden: boolean) {
    if (!this.enabled) return
    if (hidden) {
      this.stop()
      this.enabled = true
      this.paused = true
      this.state('Paused', 'Listening will resume when you return.')
    } else if (this.paused) {
      this.paused = false
      this.listen()
    }
  }
  private fail(message: string) {
    this.stop()
    this.state('Microphone disabled', message)
  }
  private async accessDenied(restarting: boolean) {
    this.stop()
    const sequence = this.generation
    this.state(
      'Recognition blocked',
      'The browser declined speech recognition.'
    )
    const help = await recognitionAccessHelp(restarting)
    if (sequence === this.generation) this.state('Recognition blocked', help)
  }
  private listen(fromStartButton = false) {
    if (!this.enabled) return
    if (document.hidden) {
      this.fail(
        'The app is in the background. Restart the microphone when you return.'
      )
      return
    }
    const sequence = ++this.generation
    let rec: SpeechRecognition
    try {
      rec = new (recognizer())()
    } catch {
      this.fail(
        'This browser could not open speech recognition. Use the board or retry.'
      )
      return
    }
    this.recognition = rec
    rec.lang = 'en-US'
    rec.continuous = false
    rec.interimResults = false
    let ended = false
    let heard = ''
    let startedAt = 0
    const current = () => this.enabled && sequence === this.generation
    const watchdog = (message: string, delay: number) => {
      clearTimeout(this.timer)
      this.timer = setTimeout(() => {
        if (current()) this.fail(message)
      }, delay)
    }
    this.state('Starting microphone')
    rec.onstart = () => {
      if (!current() || ended) return
      startedAt = Date.now()
      this.state('Listening')
      clearTimeout(this.timer)
      this.timer = setTimeout(() => {
        if (!current()) return
        rec.stop()
        watchdog(
          'Recognition stopped responding. Start the microphone to retry.',
          3500
        )
      }, 45000)
    }
    rec.onresult = (event) => {
      if (!current() || ended || heard) return
      const result = event.results[event.resultIndex]
      if (!result?.isFinal) return
      heard = result[0].transcript.trim()
      this.state('Processing')
      rec.stop()
      watchdog(
        'Recognition did not release the microphone. Start it again to retry.',
        3500
      )
    }
    rec.onerror = (event) => {
      if (!current() || ended) return
      if (event.error === 'not-allowed') {
        void this.accessDenied(!fromStartButton)
        return
      }
      if (event.error !== 'no-speech' && event.error !== 'aborted')
        this.fail(
          errors[event.error] ??
            'Speech recognition was interrupted. Start the microphone to retry.'
        )
    }
    rec.onend = () => {
      if (!current() || ended) return
      ended = true
      clearTimeout(this.timer)
      this.recognition = undefined
      if (!heard) {
        this.failures =
          startedAt && Date.now() - startedAt > 2000 ? 0 : this.failures + 1
        if (this.failures > 3) {
          this.fail(
            'Recognition repeatedly disconnected. Start the microphone to try again.'
          )
          return
        }
        this.state('Reconnecting')
        this.timer = setTimeout(() => this.listen(), 350 * (1 + this.failures))
        return
      }
      this.failures = 0
      const response = this.command(heard)
      if (!current()) return
      this.state('Speaking')
      this.stopSpeech = speak(response, (error) => {
        if (!current()) return
        if (error) {
          this.fail(error)
          return
        }
        this.timer = setTimeout(() => this.listen(), 400)
      })
    }
    try {
      watchdog(
        'The microphone did not start. Check permissions and try again.',
        12000
      )
      rec.start()
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        void this.accessDenied(!fromStartButton)
        return
      }
      this.fail(
        'The browser could not start recognition. Restart the microphone to try again.'
      )
    }
  }
}
