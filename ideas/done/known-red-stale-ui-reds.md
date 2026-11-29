---
status: done
added: 2026-11-29
sim: no
size: S
---

# known-red.json: mark help, keyboard and picker reds as stale

Verify runs found the help-link, keyboard and picker reds no longer reproduce on main (help-link-responsive merged ff2dd11a1). known-red.json is a shared file: one builder, re-run each spec 3x on the PC, then drop or mark stale. Also online-result.spec.ts is not red on main (8/8 on the PC twice); its only red was a Mac-fallback layout timeout at 'arena ends inside the viewport'.

Progress: 2026-11-29 known-red.json had only the status-ring entry (help-link, keyboard, picker, online-result entries were already gone); status-ring spec passed 3/3 on the PC (jobs 20261129-152311-short-101a37, 20261129-152810-short-93d766, 20261129-153257-short-5e1ed6); entry removed, entries now [].
