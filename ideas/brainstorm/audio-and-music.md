---
status: idea
added: 2026-11-12
priority: medium
---

# Music and sound layers

Per-stage music, KO music cut, adaptive intensity at low life, ability-specific sounds, volume sliders per bus. Currently only synth cues in the `arcade-audio` chunk.

Progress 2026-11-12: slice 1 done, hit variety. The sampled `damage` cue now plays at a rate that drops with hit size and steps through a fixed 5-entry cycle (`src/game/audio/hit-variety.ts`, used by `AudioManager.consume`; no new asset, so no licence entry). Still open: per-stage music, KO music cut for Classic, low-life intensity, ability-specific sounds beyond the legacy casts, per-bus volume sliders in Settings.

Progress 2026-11-13: slice 2 done, all synth (no new assets). Per-bus music and sound-effect volume sliders in Settings (`src/game/platform/volume-setting.ts`, device-local localStorage `tte.volumes`, applied when the battle audio is built). Low-life heartbeat in the `arcade-audio` chunk (`heartbeatGap`, quickens below 25% life, view-state driven). Per-element cast cues (fire/water/earth/air). The Arcade KO music cut already existed. Still open: per-stage music, KO music cut for Classic.

Progress 2026-11-13: slice 3 done, all synth (no new assets). Standalone elemental sound vocabulary: `playSfx(kind, element)` in `src/game/audio/sfx.ts` (eager, tiny) with the synth in the lazy `element-sfx` chunk (`src/game/audio/element-sfx.ts`). Kinds click, confirm, cast, hit, cleanse; each of fire/water/air/earth/void has its own voice (water drip and splash, fire crackle and whoosh, air gust, earth thud and crack, void hum). Needs no Arena: it makes its own AudioContext on the first pointer/key/touch gesture (silent before, per autoplay policy), resumes it, honours the saved mute flag and the Settings sound-effect volume, caps simultaneous layers. A future Cleanse ability calls `playSfx('cleanse', element)`. Not yet wired to any UI click or sim event (wiring into the eager `index` chunk needs a budget check); until then the chunk is tree-shaken out of the build. Still open: wire UI clicks, per-stage music, KO music cut for Classic.

Progress 2026-11-13: slice 4 done, `playSfx` is wired. A delegated click listener (`src/game/audio/ui-sfx.ts`, installed in `app/main.ts`, which also arms the first-gesture unlock with `primeSfx`) plays `click` for DOM controls and `confirm` for picker selections (aria-pressed/selected, radio, tab, option, select); the voice comes from the nearest `data-element`, else water. In battle `EventFx` (option `sfx`) plays `hit` in the attacker element on each Classic `damage` / Arcade `hitConfirmed`, and `Arena.playCasts` plays `cast` in the casting hero element. Test builds log every request in `__TTE__.sfxLog` (e2e `sfx-wiring.spec.ts`). Mute and the Settings sound-effect volume apply; there is no separate reduced-audio setting. Still open: per-stage music, KO music cut for Classic, tagging hero/race pickers with `data-element`.

## Follow-up (2026-11-16)

Add: per-hero SFX, announcer lines, per-arena music and a mix pass. Check licences for any third-party audio; GPU or AI audio generation is possible (see ai-generated-sound.md) but any third-party service needs owner approval. Size L. GPU-suitable: yes (generation). Owner-gated: yes for third-party services.

Status: slices 1-4 shipped (hit variety, volume buses, element sfx, ui sfx); remaining: per-hero SFX, announcer, per-arena music, mix pass (triaged 2026-11-27)

Progress (2026-11-28, ideas hygiene): 0f0885619 shipped volume sliders, heartbeat, element cues. Remains: per-hero SFX, announcer, per-arena music, mix pass.

Progress (2026-12-01): hero and race pickers tagged with data-element (hero tiles already were; stack-row buttons in roster-view and the race page plus its Back link now are), so the confirm sound follows the element. Remains: per-hero SFX, announcer, per-arena music, mix pass.
