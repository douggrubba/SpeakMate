import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VoiceController } from './controller'

class Recorder {
  onspeechstart?: () => void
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

describe('on-device recovery', () => {
  function withLocalSpeech() {
    const track = { kind: 'audio', readyState: 'live', stop: vi.fn() }
    const stream = { getAudioTracks: () => [track], getTracks: () => [track] }
    const capture = vi.fn().mockResolvedValue(stream)
    class LocalRecorder extends Recorder {
      static available = vi.fn().mockResolvedValue('downloadable')
      static install = vi.fn().mockImplementation(async () => {
        LocalRecorder.available.mockResolvedValue('available')
        return true
      })
    }
    Object.defineProperty(LocalRecorder.prototype, 'processLocally', {
      writable: true,
      value: false,
    })
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue({ state: 'granted' }) },
      mediaDevices: { getUserMedia: capture },
    })
    Object.assign(window, { SpeechRecognition: LocalRecorder })
    return { LocalRecorder, stream, track, capture }
  }
  it('offers local setup on denial, installs on request, and releases the audio track before speaking', async () => {
    const { LocalRecorder, track, capture } = withLocalSpeech()
    voice.start()
    recorders[0].onerror?.({ error: 'not-allowed' })
    await vi.advanceTimersByTimeAsync(0)
    expect(state).toHaveBeenLastCalledWith(
      'English pack needed',
      expect.any(String)
    )
    expect(LocalRecorder.install).not.toHaveBeenCalled()
    expect(capture).not.toHaveBeenCalled()
    await voice.startOnDevice(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(recorders[1]).toHaveProperty('processLocally', true)
    expect(recorders[1].start).toHaveBeenCalledWith(track)
    recorders[1].hear('E four')
    expect(say).not.toHaveBeenCalled()
    recorders[1].onend?.()
    expect(track.stop).toHaveBeenCalledOnce()
    expect(say).toHaveBeenCalledOnce()
    say.mock.calls[0][0].onend()
    await vi.advanceTimersByTimeAsync(410)
    expect(capture).toHaveBeenCalledTimes(2)
    expect(recorders[2]).toHaveProperty('processLocally', true)
  })
  it('does not offer a local recognizer after a microphone denial', async () => {
    const { LocalRecorder } = withLocalSpeech()
    vi.mocked(navigator.permissions.query).mockResolvedValue({
      state: 'denied',
    } as PermissionStatus)
    voice.start()
    recorders[0].onerror?.({ error: 'not-allowed' })
    await vi.advanceTimersByTimeAsync(0)
    expect(LocalRecorder.available).not.toHaveBeenCalled()
    expect(state).toHaveBeenLastCalledWith(
      'Recognition blocked',
      expect.stringContaining('denied')
    )
  })
  it('keeps a failed language download retryable', async () => {
    const { LocalRecorder, capture } = withLocalSpeech()
    LocalRecorder.install.mockResolvedValue(false)
    await voice.startOnDevice(true)
    expect(capture).not.toHaveBeenCalled()
    expect(state).toHaveBeenLastCalledWith(
      'English pack needed',
      expect.stringContaining('retry')
    )
  })
  it('explains repeated speech detection with no transcript', async () => {
    withLocalSpeech()
    await voice.startOnDevice(false)
    for (let i = 0; i < 2; i++) {
      await vi.advanceTimersByTimeAsync(3000)
      recorders[i].onspeechstart?.()
      recorders[i].onend?.()
    }
    expect(voice.enabled).toBe(false)
    expect(command).not.toHaveBeenCalled()
    expect(state).toHaveBeenLastCalledWith(
      'Microphone disabled',
      expect.stringContaining('returned no words')
    )
  })
  it('releases a microphone grant that arrives after Stop', async () => {
    const { track, stream, capture } = withLocalSpeech()
    let grant!: (s: typeof stream) => void
    capture.mockReturnValue(new Promise((r) => (grant = r)))
    await voice.startOnDevice(false)
    voice.stop()
    grant(stream)
    await vi.advanceTimersByTimeAsync(0)
    expect(track.stop).toHaveBeenCalledOnce()
    expect(recorders[0].start).not.toHaveBeenCalled()
  })
  it('ignores setup completion after cancellation', async () => {
    const { LocalRecorder, capture } = withLocalSpeech()
    let finish!: (success: boolean) => void
    LocalRecorder.install.mockReturnValue(new Promise((r) => (finish = r)))
    const setup = voice.startOnDevice(true)
    voice.stop()
    LocalRecorder.available.mockResolvedValue('available')
    finish(true)
    await setup
    expect(capture).not.toHaveBeenCalled()
    expect(voice.enabled).toBe(false)
  })
})
