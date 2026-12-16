---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# Mutation probe: gate-pure, gate-docs-only, gate-stale-base, pc-gate-stale (1216)

Each row: one mutation, test file run alone. New cases live in `tests/repo/ci-pure-mutation-probes-4.test.ts`.

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| gate-pure | hookMayRunT1 `stamps.length < 3` to `< 2` | red | |
| gate-pure | hookMayRunT1 median `<=` to `<` | green | median exactly 600 s |
| gate-pure | pruneList `KEEP = 200` to 201 | red | |
| gate-pure | firstErrorLine `slice(0,200)` to 201 | green | 400-char line cut at 200 |
| gate-pure | hookMayRunT1 `slice(0,3)` to `(0,4)` | green | newest three only |
| gate-pure | pushVerify `rel.length === 0 \|\|` to `&&` | red | |
| gate-pure | skipReason `code !== 0` to `> 1` | green | build exit 1 skips size:check |
| gate-pure | firstErrorLine `endsWith('FAILED:')` to `'FAILED'` | red | |
| gate-docs-only | isDocsOnly `length > 0` to `>= 0` | red | |
| gate-docs-only | DOCS_PATH `[^/]+\.md` to `.+\.md` | red | |
| pc-gate-stale | pending `> SLOT_MS` to `>=` | green | exactly one slot |
| pc-gate-stale | drop `unreachable` from stale states | red | |
| pc-gate-stale | `pendingSince != null` to `!== undefined` | green | null age |
| gate-stale-base | `behind <= max` to `<` | red | |
