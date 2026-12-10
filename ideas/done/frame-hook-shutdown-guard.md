---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Frame hook shutdown guard

Repo guard `tests/repo/frame-hook-shutdown.test.ts`: every non-test src file outside src/core that registers a per-frame Phaser hook
(update, postupdate, preupdate, step, prerender, postrender) must also unregister it on shutdown or destroy in the same file, or be on a short allowlist with a reason.

Shipped: tests/repo/frame-hook-shutdown.test.ts (3 allowlisted files with explicit owner-driven .off teardown).
