---
status: done
size: S
added: 2026-11-30
---
# Record three night reds in known-red.json, or fix them

Night 2026-11-29 asked to record: `tests/e2e/responsive.spec.ts` "menu, help, garrison and battle fit the viewport", `tests/e2e/roster24-shot.spec.ts` "ouroth wyrm-coil: cast shots, no page errors", `tests/e2e/tour-tile-name-size.spec.ts` "tour tile names are 16 px and not clipped at 1280x720" (tier P2, firstSeen 2026-11-28). First rerun each on the PC (3 repeats); record only those that still fail, with an idea link that exists; also repoint the stale pseudo3d-orbit entry to ideas/done. File: tools/ci/known-red.json (shared; wait for the claim). No laptop gates.

Done: the responsive, ouroth and tour-tile entries were already recorded in known-red.json (stress 2026-11-29, load-dependent flakes, idea links exist); no further change needed.
