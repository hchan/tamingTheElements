---
status: done
added: 2026-12-01
sim: no
size: S
---

# Claims release when the claiming slug merges

A claim on a shared file (for example `package.json`, held by the merged `rearch-s5e-manual-push-cli`) still blocks `pool:check --claim` after its branch merged, so the coordinator must `--release` by hand. Claims should auto-release when the claiming slug's `Merge ... (<slug>)` commit lands on main.

Test: a claim whose slug has a `Merge ... (<slug>)` commit on main no longer holds its shared files. Related done ideas: abandoned-claims-auto-release (no running agent), pool-check-release-flag (manual release); this one covers the merged case.
