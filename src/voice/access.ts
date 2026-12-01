import { localSpeechOption } from './onDevice'

type Policy = { allowsFeature: (feature: string) => boolean }

// This is a read-only check after a recognition failure. Asking for an audio
// stream here would introduce a second permission prompt and capture session.
export async function recognitionAccessHelp(
  restarting: boolean,
  usingLocal: boolean
) {
  const context = document as Document & {
    permissionsPolicy?: Policy
    featurePolicy?: Policy
  }
  const framed = window.self !== window.top
  if (window.isSecureContext === false)
    return 'Open SpeakMate directly at its HTTPS address, then start listening.'
  const policy = context.permissionsPolicy ?? context.featurePolicy
  if (policy?.allowsFeature('microphone') === false) {
    return framed
      ? 'This embedded page blocks microphone access. Open SpeakMate in a separate browser tab and start listening there.'
      : 'This page’s permissions policy blocks microphone access. The site host must allow the microphone for this address.'
  }

  let permission: PermissionState | undefined
  try {
    permission = (
      await navigator.permissions?.query({
        name: 'microphone' as PermissionName,
      })
    )?.state
  } catch {
    // Some browsers implement permissions.query but omit microphone support.
  }
  if (permission === 'denied') {
    return 'The browser reports microphone access is denied for this page. Check this site’s microphone setting and the browser’s microphone access in device settings.'
  }
  const status =
    permission === 'granted'
      ? 'Microphone access is already allowed. The browser declined speech recognition.'
      : 'The browser declined speech recognition. It did not report a microphone denial.'
  if (framed)
    return status + ' Open SpeakMate directly in a browser tab and try again.'
  if (permission === 'granted' && !usingLocal) {
    const local = await localSpeechOption()
    if (local) return { local }
  }
  if (usingLocal)
    return status + ' On-device speech was also declined on this device.'
  if (restarting)
    return (
      status + ' Tap Start listening to resume the interrupted voice session.'
    )
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    return (
      status +
      ' Open SpeakMate in Safari, check that Siri or Dictation is enabled, then tap Start listening.'
    )
  }
  return (
    status +
    ' Try the same address in another browser that supports speech recognition.'
  )
}
