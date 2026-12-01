import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VoiceController } from './controller'

class Recorder {
  onstart?: () => void
  onend?: () => void
  onresult?: (e: unknown) => void
  onerror?: (e: { error: string }) => void
  start = vi.fn(() => this.onstart?.())
  stop = vi.fn()
  abort = vi.fn()
  constructor() {
    recorders.push(this)
  }
  hear(transcript: string) {
    this.onresult?.({
      resultIndex: 0,
      results: [{ 0: { transcript }, isFinal: true }],
    })
  }
}
let recorders: Recorder[] = []
const say = vi.fn()
const state = vi.fn()
const command = vi.fn(() => 'Knight to F3. Confirm?')
let voice: VoiceController
beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  recorders = []
  vi.stubGlobal('window', {
    webkitSpeechRecognition: Recorder,
    SpeechSynthesisUtterance: class {},
    speechSynthesis: { speak: say, cancel: vi.fn() },
  })
  vi.stubGlobal('SpeechSynthesisUtterance', class {})
  vi.stubGlobal('document', { hidden: false })
  voice = new VoiceController(state, command)
})
afterEach(() => {
  voice.stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
describe('speech lifecycle', () => {
  it('waits for microphone release, speaks once and restarts after synthesis', () => {
    voice.start()
    recorders[0].hear('Knight to F three')
    recorders[0].hear('Confirm')
    expect(command).not.toHaveBeenCalled()
    expect(say).not.toHaveBeenCalled()
    recorders[0].onend?.()
    recorders[0].onend?.()
    recorders[0].onerror?.({ error: 'aborted' })
    expect(command).toHaveBeenCalledExactlyOnceWith('Knight to F three')
    expect(say).toHaveBeenCalledTimes(1)
    expect(recorders).toHaveLength(1)
    say.mock.calls[0][0].onend()
    vi.advanceTimersByTime(401)
    expect(recorders).toHaveLength(2)
  })
  it('tries to resume on foreground and ignores a suspended recognition session', () => {
    voice.start()
    const previous = recorders[0]
    voice.visibilityChanged(true)
    previous.hear('Confirm')
    previous.onend?.()
    expect(command).not.toHaveBeenCalled()
    voice.visibilityChanged(false)
    expect(recorders).toHaveLength(2)
    expect(state).toHaveBeenLastCalledWith('Listening')
  })
  it('keeps the microphone off on foreground after an explicit stop', () => {
    voice.start()
    voice.visibilityChanged(true)
    voice.stop()
    voice.visibilityChanged(false)
    expect(recorders).toHaveLength(1)
  })
  it('ignores callbacks after stop', () => {
    voice.start()
    const rec = recorders[0]
    voice.stop()
    rec.hear('Confirm')
    rec.onend?.()
    vi.advanceTimersByTime(5000)
    expect(command).not.toHaveBeenCalled()
    expect(recorders).toHaveLength(1)
  })
  it.each(['audio-capture', 'network', 'service-not-allowed'])(
    'stops after %s',
    (error) => {
      voice.start()
      recorders[0].onerror?.({ error })
      recorders[0].onend?.()
      vi.advanceTimersByTime(60000)
      expect(voice.enabled).toBe(false)
      expect(recorders).toHaveLength(1)
      expect(state).toHaveBeenLastCalledWith(
        'Microphone disabled',
        expect.any(String)
      )
    }
  )
  it('reports a recognition denial separately when the microphone is already granted', async () => {
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue({ state: 'granted' }) },
    })
    voice.start()
    recorders[0].onerror?.({ error: 'not-allowed' })
    recorders[0].onend?.()
    await vi.advanceTimersByTimeAsync(0)
    expect(state).toHaveBeenLastCalledWith(
      'Recognition blocked',
      expect.stringContaining('Microphone access is already allowed')
    )
    expect(voice.enabled).toBe(false)
    expect(recorders).toHaveLength(1)
  })
  it('identifies an embedding policy that blocks microphone access', async () => {
    Object.defineProperty(window, 'top', { value: {} })
    vi.stubGlobal('document', {
      hidden: false,
      featurePolicy: { allowsFeature: () => false },
    })
    voice.start()
    recorders[0].onerror?.({ error: 'not-allowed' })
    await vi.advanceTimersByTimeAsync(0)
    expect(state).toHaveBeenLastCalledWith(
      'Recognition blocked',
      expect.stringContaining('embedded page blocks microphone')
    )
  })
  it('ignores a slow permission lookup after a manual retry', async () => {
    let resolve!: (value: { state: string }) => void
    const status = new Promise((r) => {
      resolve = r
    })
    vi.stubGlobal('navigator', { permissions: { query: () => status } })
    voice.start()
    recorders[0].onerror?.({ error: 'not-allowed' })
    voice.start()
    resolve({ state: 'denied' })
    await vi.advanceTimersByTimeAsync(0)
    expect(state).toHaveBeenLastCalledWith('Listening')
  })
  it('recovers from silence and bounds immediate disconnects', () => {
    voice.start()
    for (let i = 0; i < 4; i++) {
      recorders[i].onerror?.({ error: 'no-speech' })
      recorders[i].onend?.()
      vi.advanceTimersByTime(2000)
    }
    expect(recorders).toHaveLength(4)
    expect(voice.enabled).toBe(false)
  })
  it('stops safely if synthesis never ends', () => {
    voice.start()
    recorders[0].hear('E four')
    recorders[0].onend?.()
    vi.advanceTimersByTime(20001)
    expect(voice.enabled).toBe(false)
    expect(recorders).toHaveLength(1)
  })
  it('reports an unavailable API without starting a recognizer', () => {
    vi.stubGlobal('window', {})
    voice.start()
    expect(state).toHaveBeenLastCalledWith(
      'Recognition unavailable',
      expect.any(String)
    )
    expect(voice.enabled).toBe(false)
  })
})
