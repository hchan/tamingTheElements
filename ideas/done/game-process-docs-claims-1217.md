---
status: done
priority: medium
added: 2026-12-17
---

# game-design, process-flow, balance-24-report claims check

Verified file paths, constants, scripts and counts in `docs/game-design.md`, `docs/process-flow.md` and `docs/balance-24-report.md` against code and data.
Stale and fixed:

- game-design: "character 80x80" ignored that Arcade scales the box per hero (`size.ts`); now says base box, and states the garrison cap of 10.
- process-flow: raw lanes listed two (`cpu-short`, `cpu-full`) and pointed `RawLane` at `client.ts`; there are three (`cpu-unit` added) and the type lives in `client-pure.ts`.
- balance-24-report: follow-up idea links pointed at `ideas/brainstorm/`, all are in `ideas/done/`; `SIM_VERSION` 122 is now labelled as a measurement-time snapshot (current is 166).

Pinned by `tests/repo/game-process-docs-claims.test.ts`.
