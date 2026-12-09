---
status: done
added: 2026-12-02
---

# Direct test for shadowEvidenceLine

## Problem

`shadowEvidenceLine` (tools/ci/pusher.ts) builds the one line the pusher prints about the evidence ledger before a push. It is only covered indirectly through `pushToMain` in pusher-shadow-evidence.test.ts, so a dropped branch (unset path, unknown tree, allow, refuse, unavailable) or a leaked host would not be pinned by name.

## Proposed fix

Add tests/repo/pusher-shadow-evidence-line.test.ts that calls the exported function directly with a fake `run` and a scratch ledger. No change to pusher.ts.

## Test

Cases: evidencePath unset gives undefined; empty tree gives "tree unknown"; both checks green gives "would allow"; missing evidence, red verdict and partial coverage give "would refuse" with each reason; a throwing run or unreadable ledger gives "unavailable (message)"; the line never contains a URL or host. Mutate one branch and see a case fail.
