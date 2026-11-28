---
status: in-progress
added: 2026-11-16
---

Status: partly built: render interpolation alpha from the fixed-step driver is used for sprites and aim (7a1d8a678); open: easing on stops, camera follow smoothing, foot-slide check, cycle blending.

# Movement can be made smoother (render-side)

Goal: smoother fighter movement on screen without touching the sim: sub-tick interpolation between 50 Hz sim states at the display refresh rate, easing on acceleration and stops, smoother camera follow on the pan camera, foot-sliding checks (stride length versus ground speed), and walk and run cycle blending.

Why: movement reads steppy on high-refresh displays and feet slide against the ground. Related: [backward-walk-baked-rows](../brainstorm/backward-walk-baked-rows.md), [move-animation-wings-knees](../done/move-animation-wings-knees.md), [sf-mvc-feel](../brainstorm/sf-mvc-feel.md) (walk inertia is already in the sim), [arena-panning](../done/arena-panning.md). No existing file covers interpolation.

- Size: M.
- Dependencies: render-only. The sim hash and goldens must stay unchanged (prove with the replay check); hit boxes and hit detection stay on the tick state, so interpolation must never feed back into the sim. Respect reduce-motion; keep it cheap on phones.
- GPU-suitable: no.
- Owner-gated: no.

2026-11-28: camera follow smoothing and easing on stops turned out to be built already (`arena-camera.ts` exponential ease, `pose-layer.ts` `move` follow); built the foot-slide check (`gaitSlideRatio` in `views/locomotion.ts`, every back gait within 0.85..1.4 of the forward stride, test pinned). Open: cycle blending, and a real-game stride-versus-speed check for the forward walk.
## Findings (2026-11-28, scoping only, no code changed)
Already shipped (render side): sub-tick interpolation (HoldLerp, `src/game/loop/hold-lerp.ts`, used by sprites, aim and camera); camera follow smoothing (`cameraTarget` in `src/game/fx/arena-camera.ts`, exponential ease, frame-rate independent, snaps on resets, reduce-motion aware, `src/game/fx/arena-pan.ts`); eased move amount `m` (`follow(dt, 60/140)`, `src/game/views/pose-layer.ts` ~l.262) fading lean, bob and locomotion cues in and out; per-hero stride lengths (`views/locomotion.ts` `stridePx`, `walkTime` in `assets/sheet-frames.ts`) so the walk row steps with distance walked.
Open, ranked:
1. Render-only slice (Sonnet, S, no sim impact): at a stop, `pose-layer.ts` l.264 sets `phase` to 0 the instant `m < 0.05`, so a mid-stride walk frame pops to frame 0 (a visible snap and foot pop). Fix: ease `phase` to the nearest stride boundary (or hold the pose and cross-fade to idle over about 80 ms) before zeroing; skip under reduce-motion. Files: `src/game/views/pose-layer.ts` (and a pure helper in `src/game/views/locomotion.ts` or a new small file) plus a unit test in `locomotion.test.ts`. Not a shared file. Also add a foot-slide test: for each gait, sim walk speed px/tick times ticks per walk-row cycle should equal `stridePx` times frames (pure test over `LOCOMOTION`/gait tables and the core walk speed constants; read-only on core).
2. Cycle blending (walk to idle, forward to back) is a hard frame swap for sheet heroes (`sheetFrame`, l.~384); a short alpha cross-fade of two sprites is render-only but needs a second image per fighter (M, riskier for perf); defer behind item 1.
3. Stop easing of the body itself (decel on release) is a sim change: walk inertia lives in `src/core` movement. It changes positions, so every golden replay hash, balance baselines and `SIM_VERSION` (now 122 in `src/core/version.ts`) change, and online/replay compatibility breaks. Needs an Opus planner (files: core movement system under `src/core/sim/systems`, its tests, `tests/fixtures` goldens via `golden:record`, `balance:record`, docs/PARITY.md, docs/DETERMINISM.md). Recommendation: do not do it; item 1 gives the visual effect without touching the sim. The design question (is a sim decel wanted for feel, see sf-mvc-feel) is the only reason to plan it.
Replay check for item 1: goldens must stay byte-identical (`pnpm test` golden specs, no `golden:record`).
