---
status: idea
added: 2026-12-12
priority: high
sim: no
---

# Nightly red: audio-mute spec

Failing title: "Ctrl-M toggles mute in a battle, the first key press unlocks audio, and the choice persists" (tests/e2e/audio-mute.spec.ts), nightly full e2e at 078f5c6, not known-red. Blocks the push. Suspect: audio unlock change (`void audio.unlock()`, 5f212333b).

## Findings (2026-12-12)

- Nightly status: class flaky-on-retry (failed first attempt at audio-mute.spec.ts:25, the final `expect(errors).toEqual([])`, then passed on retry); 0 flaky in summary, 3 failed.
- PC repro `pnpm e2e -- tests/e2e/audio-mute.spec.ts --repeat-each 3`: 3 passed (job 20261212-074928-short-3bc9b7, sha b028052; exit 99 only because the PC tested b028052, not HEAD 078f5c6).
- `--repeat-each 5` at HEAD acec2b5 (snapshot eb7f0d9): 5 passed, exit 0, "e2e ran on: PC".
- Verdict: flaky, not reproducible in 8/8 PC runs. The failing line is the console/pageerror collector, so the unknown is which console error fired once; the nightly report did not keep its text. Not a deterministic product or test bug; no change made. The unlock path (`audio.unlock()` returning a promise) was read and looks consistent with the spec. Coordinator: record in known-red.json as flaky P1 if wanted; next occurrence should capture `errors` text.

## Change (2026-12-12)

Detection only: tests/e2e/audio-mute.spec.ts now uses a local `collectDetailedErrors` (same filter as the shared `collectErrors` in parity/helpers, which is untouched) that records source (console type or pageerror), text, location and stack, and the final assertion prints them. The flake is recorded in known-red.json; the next occurrence will name the error. Moved to done.
