# Implementation plan

1. **iPhone feasibility.** Installable practice board with a small legal-reply opponent, microphone start, recognition, synthesis, confirmation, and recovery. Record a physical device run using the iPhone checklist. Advance for the tested mode only when the loop can continue without touching the screen.
2. **Gameplay.** Replace the practice opponent with a dedicated single-threaded Stockfish WASM worker. Negotiate supported UCI options and bound search by difficulty. Terminate obsolete searches on undo, game reset, or unmount. Bundle the matching GPL license, corresponding source, modifications, and build instructions before distributing the engine.
3. **Voice integration.** Connect the validated loop to asynchronous engine turns. Exercise game controls, promotion, capture, ambiguity, and game-ending announcements against the live worker.
4. **PWA and accessibility.** Extend the application precache to engine assets. Test offline games, orientation, accessibility, updated builds, and long sessions on the target iPhone.
