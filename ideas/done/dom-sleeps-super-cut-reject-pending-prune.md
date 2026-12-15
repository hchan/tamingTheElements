---
status: done
added: 2026-12-15
priority: medium
---

# Dom sleeps: super-cut-reject and pending-list prune

Replaced the 20 ms real sleep in super-cut-reject.dom.test.ts with vi.waitFor plus one setImmediate turn (unhandled-rejection absence check), and removed its entry and the stale idle-aura-view.dom.test.ts entry from ALLOWLIST_PENDING_BRANCHES in tests/repo/dom-no-real-sleeps.test.ts.
