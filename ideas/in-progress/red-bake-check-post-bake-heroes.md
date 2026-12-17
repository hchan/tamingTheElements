---
status: in-progress
added: 2026-12-16
sim: no
size: S
priority: high
class: process
---

# assets:bake --check red for ouroth and treenoc post-bake passes

`tools/assets/portrait-rig/ouroth-pose-boost.py` (90 frames) and `tools/assets/treenoc-shadow-strip.py` (37 frames) rewrite
baked frames after `assets:bake`, so `assets:bake --check` reported them stale (tests/repo/bake-rig-core.test.ts).

Fix: `imgWorkArea/rigs/post-bake.json` records the sha256 each script leaves; `staleFiles` judges those files by the recorded hash
instead of the raw bake bytes. No frames re-recorded. The scripts need a PIL venv, so they are not run inside `--check`.
After any `assets:bake`, re-run the script, then `assets:sheets`; update a hash only when the script output changes on purpose.
