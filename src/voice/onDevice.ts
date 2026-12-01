type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable'
const options = { langs: ['en-US'], processLocally: true }

type SpeechEngine = typeof SpeechRecognition & {
  available?: (options: LocalOptions) => Promise<Availability>
  install?: (options: LocalOptions) => Promise<boolean>
}
type LocalOptions = { langs: string[]; processLocally: boolean }
export const recognizer = (): SpeechEngine =>
  window.SpeechRecognition ?? window.webkitSpeechRecognition

export async function localSpeechOption() {
  const engine = recognizer()
  if (
    !engine?.available ||
    !('processLocally' in engine.prototype) ||
    !navigator.mediaDevices?.getUserMedia
  )
    return
  try {
    const availability = await engine.available(options)
    if (availability === 'available') return 'use' as const
    if (
      (availability === 'downloadable' || availability === 'downloading') &&
      engine.install
    )
      return 'install' as const
  } catch {
    // The browser can expose the API while disallowing local recognition.
  }
}

export async function installLocalEnglish() {
  // Call install directly from the setup button's user gesture.
  const engine = recognizer()
  return (
    !!(await engine.install?.(options)) &&
    (await engine.available?.(options)) === 'available'
  )
}
