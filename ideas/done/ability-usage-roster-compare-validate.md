---
status: done
added: 2026-12-13
priority: low
Sim: no
---

# ability-usage: validate --roster and --compare up front

`tools/sim/ability-usage.ts` silently ignored an unknown `--roster` (fell back to the default races) and read the `--compare` file only after the whole measurement. Now an unknown roster (allowed: legacy, released, full) and an unreadable or unparseable compare file exit 2 with a message naming the flag, before any simulation. The header names the roster. Tests in `tests/repo/ability-usage.test.ts`.
