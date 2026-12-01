---
status: done
added: 2026-12-01
sim: no
---

# Training: clip recorded during session load is lost

Finding: the handover already shipped in commit 0082f88b9 (training-late-session-handover): `createClipController().flush()` is called in `src/game/app/training.ts` once the dynamic `training-setup` import resolves. Only a controller-level test covered it; the page wiring (the `clips.flush()` call) had none.

Done: added a dom test in `src/game/app/training-live.dom.test.ts` that records and stops a clip before the session has loaded, then expects the dummy to receive a non-empty clip once ready. It fails with `clips.flush()` removed and passes with it. No source change was needed.
