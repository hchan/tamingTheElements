---
status: done
priority: high
added: 2026-12-09
---

# Fix lint red on main (unused CAMERA_ZOOM_MIN)

The camera-doc-dom-free merge left an unused `CAMERA_ZOOM_MIN` in tests/repo/arena-camera-doc.test.ts, which turned the PC gate red (lint) and froze the merge queue. Removed it.
