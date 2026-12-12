---
status: done
added: 2026-12-11
priority: medium
---

# Echo chime: render-view stage-2 field and live ripple-cue feed (dark)

Done (echo-chime-view-dark). `RenderArcade.trapRing` (src/core/sim/view.ts) holds, per trap slot, the game ticks until a Resonance Chime's second ring, else -1 (stage rule copied from the observation: Gust, armAt < 0, Echo owner). `TRAP_VIEW_STRIDE`, SimState and hashed state are untouched; the array is reused per frame. `mountArcadeAudio` takes an optional chime view and maps it through `chimeRipples` (src/game/audio/arcade-cues.ts) into the ripple watch; `arcade-setup.ts` passes the render view. Flag RESONANCE_CHIME_ENABLED stays false, so every entry is -1 and no ripple plays. SIM_VERSION unchanged. Tests: src/core/sim/view-chime.test.ts, src/game/audio/chime-ripple.test.ts.

Parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md).
