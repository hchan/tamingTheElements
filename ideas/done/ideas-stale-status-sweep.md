---
status: done
added: 2026-12-15
priority: medium
---

# Sweep stale `status: idea` files whose slug has merge commits

Checked all ideas/brainstorm files with merge commits on main for their slug (17 by `--grep="(<slug>)"`, plus a looser slug grep for files with no open markers). None had its own acceptance fully met, so nothing was moved:

- lavax-clash-immune-shot: dark flag only, balance/Opus plan still open.
- wispera-fearful-lightning: `WISPERA_STORM_ENABLED` still false, side-by-side gate not passed.
- hot-dot-abilities: flags dark, retunes NO-GO or unmeasured, more roster abilities owed.
- hero-facing-wrong-direction-1212, hero-silhouette-proportions, splash-and-montage-art, pseudo-3d-ability-and-status-animations: art/visual items remain.
- lobby-09-live-smoke, live-browser-rerun-after-driver-limits: live relay runs owed (OPEN slices).
- mvc-training-mode-assists: default still off until delayed-hyper-core-export lands.
- action-bar-rethink-hero-kits, archon-adept-minion-foundation, archon-freeze-heal-remove, archon-special-piece-behaviours, signature-slot3-cyclonius, signature-slot3-echo: dark flags, flips and balance owed.
- rearch-evidence-and-single-pusher: slice 5h and caller wiring open.
- hero-sd-v3-tooling-port: matched only a triage commit; still undecided.

Result: no ideas moved; no tests or code changed.
