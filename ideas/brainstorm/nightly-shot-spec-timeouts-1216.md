---
status: idea
added: 2026-12-16
sim: no
priority: high
---

# Nightly reds: two shot specs time out at 60 s

Full e2e for ac4ad95 (collected 2026-12-16): 4 failed, 3 unrecorded.
- tests/e2e/arcade-floor-contrast-shots.spec.ts:115 "veil tuning shots on the arcade air stage": Test timeout of 60000ms exceeded.
- tests/e2e/headless-fixed-tick-shots.spec.ts:119 "fixed-tick shot of the hit-stop hold": Test timeout of 60000ms exceeded.
Also red (server-side, relay): online-result.spec.ts:166 "Connection lost. The match ended with no winner", online-lobby-live.spec.ts:76 `#lobbyShow` not found. Those go to the backend session with evidence, not here.

Goal: rerun both shot specs on the PC (`pnpm e2e -- <spec> --repeat-each 3`), find whether the 60 s is a slow loop (many shots, SwiftShader) or a hang, fix the spec (fewer shots or a longer per-test timeout with a stated reason) and keep what it proves.
Acceptance: both specs pass 3/3 on the PC; copy the `e2e ran on:` line.
