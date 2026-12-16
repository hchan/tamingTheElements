---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Builder check runs dom tests affected by changed ui modules

Cause: a dom test (guide.dom.test.ts) went red because a builder changed src/ui/screens/guide-data.ts and ran only its own test. `check:builder` used `vitest related` for the root project list but never named the dom project. Fix: tools/ci/dom-affected-tests.ts (pure, injectable selector following relative imports) feeds a `vitest run --project dom <tests>` step in `planBuilder`; tests/repo/dom-affected-tests.test.ts covers it. Closes the gap recorded in dom-red-merge-check-gap.
