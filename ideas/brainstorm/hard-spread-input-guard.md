---
status: idea
added: 2026-12-12
priority: low
---

# hard-spread tool: guard against non-tournament input

`tools/sim/hard-spread.ts` crashes ("t.ranking is not iterable") on JSON without a `ranking` array and turns a missing `winRate` into NaN.

- **Files:** tools/sim/hard-spread-pure.ts, tools/sim/hard-spread.ts, tests/repo/hard-spread.test.ts
- **Goal:** pure `asTournament(label, json)` throws `"<label>: not a tournament JSON (want ranking[].race string, winRate 0..1)"` on a bad shape; `main` catches read, parse and shape errors, prints one stderr line and returns 2. No change to the report maths, no sim run.
- **Test:** rejects `{}`, `{ranking: 3}`, `winRate: "0.5"`, `winRate: 1.5`; accepts a valid two-hero ranking unchanged; existing tests pass.
- **Acceptance:** the tool on a non-tournament JSON prints one error line and exits 2; gate:fast green.
