---
status: done
priority: low
added: 2026-12-30
sim: no
size: S
class: bug
---

# Sound cues pile up while the audio context resume is pending, then burst

A first keydown without user activation (Escape, or the pad's B, which `pad-nav.ts` sends as a synthetic Escape)
creates the context and leaves `resume()` pending. Both the page-long `sfx.ts` and the battle `AudioManager` started
sources on the suspended context. A pad player who never presses B has no context, so nothing queued.

## Outcome

Fixed: one-shot cues are dropped unless the context is running; the match-end tail falls back to the battle context;
a later gesture calls `resume()` again. Test: `src/game/audio/held-context-cues.test.ts`.
