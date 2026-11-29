---
status: idea
added: 2026-11-29
sim: no
size: S
---

# known-red.json: mark help, keyboard and picker reds as stale

Verify runs found the help-link, keyboard and picker reds no longer reproduce on main (help-link-responsive merged ff2dd11a1). known-red.json is a shared file: one builder, re-run each spec 3x on the PC, then drop or mark stale. Also online-result.spec.ts is not red on main (8/8 on the PC twice); its only red was a Mac-fallback layout timeout at 'arena ends inside the viewport'.
