---
status: idea
added: 2026-12-23
priority: low
---
# Arena Restart blocks the main thread about 5 s on the PC

The pause-menu Restart click returns after about 4.8 s on the PC (SwiftShader) because the restart rebuilds the arena scene synchronously (found by e2e-pause-menu-restart-trim-1223). Check whether the rebuild could reuse loaded hero sheets or the scene instead of a full rebuild; the e2e test (tests/e2e/pause-menu.spec.ts, Restart) would drop from about 12 s to about 6 s.
