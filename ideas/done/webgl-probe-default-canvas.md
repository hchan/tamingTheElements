---
status: done
added: 2026-12-08
sim: no
size: S
---

# webgl probe default canvas

`detectWebgl` in `src/game/boot/webgl-check.ts` takes a required `createCanvas`, and about 7 call sites pass the same `() => document.createElement('canvas')`. Default it in one place and drop the lambda from the callers. Tests keep injecting a fake canvas. `training.ts` (uses an injected `doc`) stays as is.
