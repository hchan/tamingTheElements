---
status: done
priority: medium
added: 2026-12-10
sim: no
size: S
---

# Tour boss and About shot specs

Done twin. Committed long-gate (P2) screenshot specs so the two shots do not stay throwaway:
tests/e2e/tour-boss-splash-shot.spec.ts (stage 8 boss splash, 1280x720, `holdSplash`) and
tests/e2e/about-backdrop-shot.spec.ts (About credits backdrop, 1280x720). Both are in tools/ci/test-tiers.json.

Follows [tour-boss-title-card-splash](tour-boss-title-card-splash.md) (owed boss shot) and
[backdrop-screenshots-verify](backdrop-screenshots-verify.md) (About had no committed spec).

Findings from the shots: the boss splash VS row and subtitle are readable with no overlap, but the "Final stage" heading is not visible in the image (only "The Eternal Void" and the subtitle show at the top); the About text is readable on the dark scrim panel.
