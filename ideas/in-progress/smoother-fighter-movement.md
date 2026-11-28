---
status: in-progress
added: 2026-11-16
---

Status: partly built: render interpolation alpha from the fixed-step driver is used for sprites and aim (7a1d8a678); open: easing on stops, camera follow smoothing, foot-slide check, cycle blending.

# Movement can be made smoother (render-side)

Goal: smoother fighter movement on screen without touching the sim: sub-tick interpolation between 50 Hz sim states at the display refresh rate, easing on acceleration and stops, smoother camera follow on the pan camera, foot-sliding checks (stride length versus ground speed), and walk and run cycle blending.

Why: movement reads steppy on high-refresh displays and feet slide against the ground. Related: [backward-walk-baked-rows](../brainstorm/backward-walk-baked-rows.md), [move-animation-wings-knees](../done/move-animation-wings-knees.md), [sf-mvc-feel](sf-mvc-feel.md) (walk inertia is already in the sim), [arena-panning](../done/arena-panning.md). No existing file covers interpolation.

- Size: M.
- Dependencies: render-only. The sim hash and goldens must stay unchanged (prove with the replay check); hit boxes and hit detection stay on the tick state, so interpolation must never feed back into the sim. Respect reduce-motion; keep it cheap on phones.
- GPU-suitable: no.
- Owner-gated: no.

2026-11-28: camera follow smoothing and easing on stops turned out to be built already (`arena-camera.ts` exponential ease, `pose-layer.ts` `move` follow); built the foot-slide check (`gaitSlideRatio` in `views/locomotion.ts`, every back gait within 0.85..1.4 of the forward stride, test pinned). Open: cycle blending, and a real-game stride-versus-speed check for the forward walk.
