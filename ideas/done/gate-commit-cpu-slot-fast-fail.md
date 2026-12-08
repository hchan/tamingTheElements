---
status: done
added: 2026-11-29
size: S
---

# gate:commit: fail fast into the manual fallback when cpu-slot is busy

Builders' `gate:commit` waited about 30 minutes for a cpu-slot (exit 75 at load above the 21 cap) several times on 2026-11-29, then ran the manual fallback (eslint, typecheck, depcruise, vitest related). Idea: when load is above the cap at start, print the fallback and run it straight away (or cap the wait at a few minutes). Test: a pure function deciding wait vs fallback from load and wait elapsed.
