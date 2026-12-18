---
status: done
added: 2026-12-17
sim: no
size: S
priority: low
---

# Action-bar design doc claims check (1217)

status: in-progress
added: 2026-12-17
priority: low

Check `docs/design/action-bar-hero-kits.md` against the code: cited paths, flags, hero names, slot names, cooldown and damage numbers, idea links.

Result: the doc was accurate except a doubled "new new file" and a stray "(new)" in the S2 and S3 rows (fixed, file paths now in code
style). `tests/repo/action-bar-design-claims.test.ts` pins paths, dark/live flags, the 12-hero table, cooldowns and numbers, elemental names
and idea links. It fails on the old doc (the "new new" check).
