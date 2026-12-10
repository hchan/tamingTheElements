---
status: done
sim: no
size: S
added: 2026-12-08
---

# touch-overlay unlaid-canvas assert

`syncTouchOverlays` test "does nothing without a document or a laid-out canvas" omits the doc arg, so under node it only hits `if (!doc) return` and asserts `.not.toThrow()`. The zero-size-canvas guard is untested. Split into an explicit-undefined-doc case (canvas rect never read) and a fake-doc zero-size case (rect read once, no doc query). Test only.
