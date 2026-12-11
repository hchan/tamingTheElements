---
status: done
sim: no
size: S
added: 2026-12-08
---

# e2e raw waits in five specs

Replaced the single raw `waitForFunction` in battle-failures, smooth-movement, pseudo3d-rope, signature-fx and storage-guards specs with the
labelled `waitFor` from tests/e2e/support/wait; their counts in tests/repo/fixtures/e2e-raw-waits.json are 0.
