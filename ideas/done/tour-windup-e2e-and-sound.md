---
status: done
added: 2026-11-28
---

# Tour stage 1 wind-up: long-gate e2e plus a wind-up sound

## Goal
Add a long-gate e2e spec covering the stage 1 wind-up ring in the Tour, and add a wind-up sound cue for it.

## Why
The wind-up ring has no browser coverage and is silent. The cue helps players read the telegraph.

## Size
Small to medium (one spec, one audio cue and its manifest entry).

## Sim-blocked
no

## Shared files
Audio/asset manifest (one agent at a time).

## Shipped
2026-11-28: long-gate spec tests/e2e/tour-windup.spec.ts (ring shrinks and brightens, one cue); wind-up plays playSfx(cast, fire) once at its start (tour.ts, tour-windup.ts onStart); test-build `__TTE__.windup` probe.
