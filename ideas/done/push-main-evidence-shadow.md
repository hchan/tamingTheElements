---
status: done
added: 2026-12-10
priority: medium
---

# push:main writes evidence shadow rows

tools/ci/push-main.ts now passes `evidencePath: defaultEvidencePath(common)` to `pushToMain`, as nightly-fix-land does, so manual pushes append rows to evidence-shadow.jsonl. Shadow only: no bindEvidence, a push is never blocked. pusher.ts untouched. Feeds rearch-evidence slice 5h. Tests: tests/repo/push-main.test.ts.
