---
status: done
added: 2026-11-28
---

# tour-tile-name-size flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/tour-tile-name-size.spec.ts` "tour tile names are 16 px" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

Resolved 2026-11-28: not reproducible on the idle PC (20/20 before); hardened the spec to wait on document.fonts.ready before measuring (20/20 after); load-dependent font fallback was the likely race.

## Shipped (2026-11-28)

Verified on main 4ffb4f480: spec green on 3 of 3 PC short-lane runs (jobs 20261129-004919-short-ca42dd, 20261129-010748-short-4e84bf, 20261129-013843-short-25686c); known-red entry set to fixed.

## Cause re-diagnosis (2026-11-28, test-only, no browser run)

The app ships no `@font-face` (`git grep @font-face src index.html` is empty; system font stack), so `document.fonts.ready` is a no-op and the earlier "font fallback" cause cannot be the race. Tile name size is `1em` of the 16 px `.vsStage` (src/ui/styles/tour-pick.css), so a size below 16 is not a CSS outcome; the failure is a layout measurement taken mid-settle under load (grid column count / media query / picker re-render after the first tile turns visible), which flips the `clipped` or text-outside-tile checks.

Hardening in tests/e2e/tour-tile-name-size.spec.ts: wait two animation frames, then `expect.poll` (with `message`) the list of violations until empty, 10 s cap; a real clip still fails and names the offending tile and reason. Label: long gate (untagged, 2 viewports).

Needs verification (not done here, no browser): rerun on the PC 3x before the change (git stash of the spec, or main) and 3x after, via the e2e router, copying the `e2e ran on:` line.

Unrelated: `tests/repo/e2e-raw-waits.test.ts` also reports `chaos-halo-floors-shot.spec.ts: waitForFunction 1 > allowed 0` on main (not touched here).
