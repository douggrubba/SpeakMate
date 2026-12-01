# SpeakMate

An installable, client-side chess voice prototype for iPhone feasibility testing. Start listening, say “Knight to F three”, then say “Confirm”. The practice computer replies, the app announces the turn, and recognition restarts after synthesis.

## Run

Use Node 22.12 or later.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run build
npm run preview
```

Serve the generated `dist/` directory at the root of a trusted HTTPS origin for iPhone testing. The production build registers a service worker and precaches all application assets. Development mode is for local iteration.

## Current scope

The feasibility board supports touch moves, coordinate and piece-based voice moves, origin clarification, castling, captures, promotion choice, confirmation, local persistence, undo, resignation, and PGN export. Square labels support Apple Voice Control. The voice guide lists supported commands. Recognition and synthesis use the browser’s English-language speech APIs.

The practice computer selects deterministic legal replies so repeated device runs can exercise the same position. Stockfish, worker cancellation, and difficulty selection are scheduled for Phase 2 after the physical-device voice trial. The prototype ships no engine binary.

The foreground voice loop starts from a user gesture. Permission failures, disconnections, and speech timeouts produce a visible recovery state. Browser speech availability offline is device-dependent.

If the default recognizer refuses to start with microphone permission already granted, supported browsers offer **Use on-device speech** or **Install English speech pack**. Installation requires an explicit click and an initial download managed by the browser. On-device mode uses a live microphone track and releases it before spoken feedback. The selection lasts for the current page session. Browser-level policy and microphone denials still apply.

## Project notes

- [Implementation plan](docs/plan.md)
- [Manual iPhone test sheet and decision criteria](docs/iphone-checklist.md)
- [Architecture and conventions](AGENTS.md)

## Artwork

The chess piece sprite is by Cburnett and Rfc1394, adapted by shaack. The original attribution is preserved in the bundled SVG. [Source](https://github.com/shaack/cm-chessboard/blob/master/assets/pieces/standard.svg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)

Before distributing Stockfish, include its GPLv3 license and the corresponding source for the exact WASM release, including build scripts and local modifications. [Stockfish license and distribution guidance](https://github.com/official-stockfish/Stockfish#terms-of-use)
