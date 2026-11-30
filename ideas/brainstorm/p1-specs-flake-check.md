---
status: idea
added: 2026-11-29
---
<<<<<<< HEAD
=======

>>>>>>> main
# Flake check for the four unrecorded P1 reds

Goal: help-controls (Help at 1280x720 Jump to label), hero-unselect (World Tour picker tile names), keyboard (no keyboard trap on #help), picker-bar (three slots above the bar). Run each with `pnpm e2e:flake --repeat 10 --grep "<title>"` through the router (PC). Always use --grep. Passing all repeats: record in tools/ci/known-red.json as flaky (one builder owns that file). Failing: find the cause and fix, then rerun.
Acceptance: each is recorded as known-red or fixed with 3 green runs.
