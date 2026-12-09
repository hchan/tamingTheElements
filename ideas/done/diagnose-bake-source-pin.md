---
status: done
sim: no
size: S
added: 2026-12-08
---

# diagnose bake source pin

tests/repo/bake-source-pin.test.ts is red on main. Find the commit that changed pinned baker source without a pin update; re-record the pin if behaviour-neutral, else file ideas/brainstorm/bake-source-pin-needs-bump.md.

Result: commit 0caa09d05 (tools-repo-root-share) changed one line in tools/assets/bake-rig.ts (root now from tools/repo-root.ts; same path value), no pixel effect, so the pin was re-recorded without a BAKE_VERSION bump.
