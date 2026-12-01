# iPhone voice feasibility

**Status: awaiting a physical iPhone run.** No iOS microphone, device permission prompt, or installed iOS app was available in development. Automated tests supply recognition events and simulate synthesis completion. They establish ordering and game behavior only.

Record the iPhone model, iOS version, language, Siri/Dictation settings, audio route, connection, and build date. Run every check twice, once in Safari and once from the Home Screen. A visible microphone API alone does not establish that recognition can start.

## Set up

1. Open the production app over trusted HTTPS in Safari. Allow the initial load to complete. A LAN IP served over plain HTTP is unsuitable for this test. For a self-hosted copy, serve the contents of `dist/` at the origin root.
2. From Safari’s Share menu choose Add to Home Screen, enable Open as Web App if offered, and launch the icon. Verify the app opens without Safari’s normal tab controls.
3. Start a new game as White. Keep confirmation enabled. Test with the audio route and speaking volume intended for actual use.

## Test sheet

For each cell record pass, fail, or unavailable, plus the number of extra touches. Record the exact transcript and status on failure.

| Check | Safari | Home Screen |
|---|---|---|
| First permission request, denial, then explicit retry after permission is restored | Untested | Untested |
| One initial Start listening gesture reaches Listening | Untested | Untested |
| “Knight to F three” is repeated aloud and the board waits for confirmation | Untested | Untested |
| “Cancel” keeps the position. A second proposal followed by “Confirm” plays exactly once | Untested | Untested |
| The computer reply is announced, then Listening returns without another tap | Untested | Untested |
| Play ten consecutive full turns using only speech. Count every extra gesture | Untested | Untested |
| Stay silent through two recognition timeouts and then issue a legal move | Untested | Untested |
| At high speaker volume, announcements never appear as recognized commands | Untested | Untested |
| Try an illegal move and a misheard phrase. The board stays unchanged | Untested | Untested |
| “Undo” removes a full turn. “Repeat last move” identifies the latest move | Untested | Untested |
| With confirmation disabled, a legal voice move goes through once | Untested | Untested |
| Interrupt with Siri, an incoming call, and a Bluetooth audio-route change separately. Record automatic recovery or required restart | Untested | Untested |
| Background or lock the phone during a proposal, return and confirm the same proposal. Record required gestures | Untested | Untested |
| “Stop listening” releases the mic and silence persists. Restart is explicit | Untested | Untested |
| Complete a game by resignation and confirm. “New game” plus “Confirm” restarts hands-free | Untested | Untested |
| With the app mic off, use native Voice Control to “Tap E2”, “Tap E4”, and “Tap New Game” | Untested | Untested |
| Rotate the screen, enlarge text, and use VoiceOver to inspect square coordinates and piece descriptions | Untested | Untested |
| After an online production load, close the app, enable airplane mode, then relaunch. Make a touch move and verify the computer reply | Untested | Untested |
| While offline, try recognition independently and record the actual error or success | Untested | Untested |
| Reload and verify the position, history, theme, color, and confirmation preference | Untested | Untested |

To test the first permission denial, use a fresh site permission state. Note whether the OS requests microphone and speech recognition permissions separately and whether approval persists on relaunch. Use a new game before each opening-square example.

## Decision

A viable foreground voice loop requires consecutive turns after initial consent with zero extra gestures, no self-triggered command, and no ambiguous or illegal move committed. Classify each mode separately. Record interruptions that require a tap and whether native Voice Control can perform that tap. Test a full-length session before relying on this during a donation.

| Mode | Result | Extra gestures | Blocking observation |
|---|---|---|---|
| Safari | Pending | — | Physical device needed |
| Installed PWA | Pending | — | Physical device needed |

WebKit describes Safari recognition as using Siri’s speech engine. Its earlier report on Home Screen web apps documents an installation-specific limitation. Actual availability depends on the tested device and release. [WebKit release notes](https://webkit.org/blog/11648/new-webkit-features-in-safari-14-1/) · [WebKit issue 225298](https://bugs.webkit.org/show_bug.cgi?id=225298)

The app stores no audio. The platform speech service controls processing and may need a network connection. Application caching covers the interface, font, piece artwork, and practice gameplay. [Web Speech API](https://webaudio.github.io/web-speech-api/)
