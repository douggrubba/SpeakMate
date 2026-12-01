// Recognition must already have ended when this function is called.
export function speak(text: string, done: (error?: string) => void) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    done(
      'Spoken feedback is unavailable. Use the board or Apple Voice Control.'
    )
    return () => {}
  }
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  let active = true
  function finish(error?: string) {
    if (!active) return
    active = false
    clearTimeout(timer)
    done(error)
  }
  const timer = setTimeout(
    () => finish('Spoken feedback timed out. Start the microphone to retry.'),
    20000
  )
  utterance.onend = () => finish()
  utterance.onerror = () =>
    finish('Spoken feedback was interrupted. Start the microphone to retry.')
  window.speechSynthesis.speak(utterance)
  return () => {
    active = false
    clearTimeout(timer)
    window.speechSynthesis.cancel()
  }
}
