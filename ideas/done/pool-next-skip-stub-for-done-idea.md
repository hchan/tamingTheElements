---
status: done
added: 2026-12-01
sim: no
size: S
---
# pool:check --next skips brainstorm stubs whose slug is already done

Untracked brainstorm stubs whose slug already exists in `ideas/done` wasted four builder launches on 2026-12-01: nightly-precheck-git-env-pollution, rearch-s5c-a-pusher-sync, rearch-s5c-fixloop-uses-pusher, and (suspected) rearch-s5d-cleannight-uses-pusher.

Proposed change:
- `pool:check --next` skips any brainstorm file whose slug also exists in `ideas/done`.
- A repo test fails on a tracked `ideas/brainstorm/<slug>.md` whose slug is also in `ideas/done`.
