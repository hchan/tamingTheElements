---
status: done
added: 2026-12-13
priority: medium
---

# Menu SFX context never re-resumed

`createSfx` detached every gesture listener before `ctx.resume()` settled, and `play()` never checked the context state, so a refused first
resume or a later suspend/interrupt (Safari tab switch) left all menu and UI cues silent. Fix in `src/game/audio/sfx.ts`: the single context is
kept, listeners detach only once a resume resolves, and `play()` calls `resume()` when the state is not `running` (rejections swallowed). Tests in
`src/game/audio/sfx-unlock-failure.test.ts`.
