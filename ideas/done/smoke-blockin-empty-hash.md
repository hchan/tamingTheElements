---
status: done
added: 2026-12-13
priority: low
---

# smoke.sh blockin determinism passes on zero output files

`tools/assets/hero-sd/smoke.sh` hashed the blockin output with `find | sort | xargs shasum | shasum`. When blockin.py wrote no files,
the outer `shasum` still hashed empty input, both runs matched and the check printed `PASS blockin determinism`.

Fix: count the output files first and print `FAIL blockin determinism (no output files)` with exit 1 when there are none.
Test: `tests/repo/hero-sd-smoke.test.ts` runs a copy of the script with a stub python that writes nothing.
