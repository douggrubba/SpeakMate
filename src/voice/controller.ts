import { recognitionAccessHelp } from './access'
import { installLocalEnglish, recognizer } from './onDevice'
export { recognizer } from './onDevice'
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
  | 'English pack needed'
  | 'On-device speech ready'
  | 'Installing English pack'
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
  private local = false
  private input?: MediaStream
  private releaseInput() {
    this.input?.getTracks().forEach((track) => track.stop())
    this.input = undefined
  }
  private paused = false
  private failures = 0
  private emptyUtterances = 0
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
    this.releaseInput()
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
    this.emptyUtterances = 0
    this.listen(true)
  }
  async startOnDevice(install: boolean) {
    this.stop()
    const sequence = this.generation
    if (install) {
      this.state(
        'Installing English pack',
        'Chrome is setting up English speech recognition on this device.'
      )
      try {
        const ready = await installLocalEnglish()
        if (sequence !== this.generation) return
        if (!ready) throw new Error('Language pack unavailable')
      } catch {
        if (sequence === this.generation)
          this.state(
            'English pack needed',
            'Chrome could not install its English speech pack. Check the connection and retry the download.'
          )
        return
      }
    }
    if (document.hidden) {
      this.state(
        'On-device speech ready',
        'Start on-device speech when you return to the game.'
      )
      return
    }
    this.local = true
    this.start()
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
    const help = await recognitionAccessHelp(restarting, this.local)
    if (sequence !== this.generation) return
    if (typeof help === 'string') this.state('Recognition blocked', help)
    else if (help.local === 'install')
      this.state(
        'English pack needed',
        'Microphone access is allowed. Download the browser’s English speech pack to recognize moves on this device.'
      )
    else
      this.state(
        'On-device speech ready',
        'Microphone access is allowed. Use the installed English speech pack to recognize moves on this device.'
      )
  }
  private async listen(fromStartButton = false) {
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
    let detectedSpeech = false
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
    rec.onspeechstart = () => {
      if (current() && !ended) detectedSpeech = true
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
      this.releaseInput()
      clearTimeout(this.timer)
      this.recognition = undefined
      if (!heard) {
        if (this.local && detectedSpeech && ++this.emptyUtterances >= 2) {
          this.fail(
            'On-device recognition detected speech twice but returned no words. Check the input selected in Chrome, then retry.'
          )
          return
        }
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
      this.emptyUtterances = 0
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
      if (this.local) {
        if (!('processLocally' in rec)) {
          this.fail(
            'This browser no longer offers on-device speech recognition.'
          )
          return
        }
        rec.processLocally = true
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1 },
        })
        if (!current()) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        this.input = stream
        const track = stream.getAudioTracks()[0]
        if (!track || track.readyState !== 'live') {
          this.fail(
            'The microphone did not supply a live audio track. Check the selected input in Chrome.'
          )
          return
        }
        rec.start(track)
      } else rec.start()
    } catch (error) {
      if (!current()) return
      if (this.local && !this.input) {
        this.fail(
          'Chrome could not open the microphone for on-device speech' +
            (error instanceof DOMException ? ' (' + error.name + ').' : '.') +
            ' Check the selected input in Chrome.'
        )
        return
      }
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
