# SpeakMate

- The first release is a voice feasibility prototype. Read docs/iphone-checklist.md before interpreting browser test results or starting the Stockfish phase. Record Safari and standalone observations separately.
- Resolve speech against chess.js legal moves in src/voice/commands.ts. Keep parsing synchronous and independent of React. Revalidate a proposal against the current position when committing it.
- The speech controller owns recognition, retries, and synthesis. Invalidate obsolete callbacks on stop and wait for recognition to end before speaking. UI state alone cannot prevent microphone feedback.
- Use React state and props for the game, interface, and preferences. Keep the client self-contained. Save move history so repetition detection survives reloads.
- Keep square names equal to their coordinates for Apple Voice Control. Convey turn, selection, outcomes, and speech state in text as well as visually.
- Run npm test and npm run build after changing the interaction loop.
