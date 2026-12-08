---
status: done
added: 2026-11-29
sim: no
size: S
---

# Sweep brainstorm ideas that already merged

Several `ideas/brainstorm/` files are already done on main (for example `nightly-fix-worktree-low-disk`: its slug has a `Merge ... (slug)` commit and a Progress line saying the work shipped) yet still count as launchable candidates. Find them (`git log main --grep='(<slug>)'` plus a Progress line), `git mv` each to `ideas/done/` with `status: done`, and keep `tests/repo/ideas-queue.test.ts` green. Only move files whose whole acceptance is met; leave partial ones and note what is open.

Files: ideas/brainstorm (moves only)
Sim: no
Tests: tests/repo/ideas-queue.test.ts
Acceptance: the brainstorm count falls; no idea with open work is moved.

Progress (2026-11-29, pass 1): moved 8 to done (cc-fx-parts-orbit-test, disk-guard-tick-aggressive-below-floor, fight-banner-overlap-super-effect, fixed-tick-shots-light-hit-case, online-result-relay-reds-evidence, pool-next-hide-files-already-on-main, tour-map-svg-hidden-in-card, nightly-fix-worktree-low-disk). Left (open remainder named): status-ring-draw-stack-timeout, idle-element-auras, live-browser-rerun-after-driver-limits, nightly-watch-sleep-manual-check, tour-stage-opening-damage-remeasure, training-frame-data-accuracy, lobby-09-live-smoke, nightly-not-pushed-2026-11-29, nightly-push-blocked-unrecorded-reds, test-pyramid-shift-e2e-down, dynamic-weather-during-match. Higher-count merged slugs (ability-telegraphs, menu-cleanup, audio-and-music, etc.) not individually audited; a pass 2 may check them.

Shipped: 7ecc09534 Sweep shipped ideas to done; ae8408d33 Merge (brainstorm-stale-sweep-2) (`git log main --oneline --grep=brainstorm-stale-sweep-2 | head -3`).
