---
status: in-progress
added: 2026-12-23
priority: medium
sim: no
class: bug
---

# arcade-defence spec flakes under load: guard-break line read from the live region (e2e-arcade-defence-flake-1223)

tests/e2e/arcade-defence.spec.ts passed only on retry in 3 of the last 5 full important PC runs and failed once ("a guard break is
spoken", run raw-20261223-005819-full-a6210a). Open P2 in tools/ci/known-red.json (watch: ideas/brainstorm/e2e-load-flakes-watch-1222.md).
Suspected race: with fastAnnounce the "Your guard broke." line is replaced in the live region by a later line before the poll sees it;
assert on `__TTE__.announcer.history()` instead (ideas/done/e2e-announcer-history-1221.md).
