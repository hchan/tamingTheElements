---
status: done
priority: medium
added: 2026-12-10
---

# Main red: ideas status and test tiers

A fresh gate:commit on main had two reds. `ideas/done/ff-summons-demo-hook.md` used a `Status: done` body line instead of front matter, and `tools/ci/test-tiers.json` had no tier for `bench-heal-pip-shot.spec.ts`. Added the front matter and a P2 tier (like the other *-shot specs); no behaviour change.
