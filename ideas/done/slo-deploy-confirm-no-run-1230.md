---
status: done
class: bug
added: 2026-12-30
priority: medium
sim: no
---

# slo:check reported a missing deploy run that existed

## Goal

The `deploy` stage once breached ("no deploy run" 167 min after the push) although a successful run of ci.yml for that commit
existed: the `gh run list --commit` query evidently returned an empty list. A rerun minutes later passed.

## Outcome

`deployFacts` now confirms an empty commit-filtered list with a listing without `--commit`, filtered by headSha in code. A
confirmation that cannot be read is unknown (warn). Test: `tests/repo/slo-deploy.test.ts`.
