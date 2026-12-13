---
status: done
priority: low
added: 2026-12-10
---

# board-scene-doc-stale

The Board class comment said it was not registered in the boot config, but it is in the scene list. The comment now says it is registered, not autostarted (Boot is first), opens only via the dev `?ff=boardDemo` flag and has no menu entry yet (owner-gated). Added a dom test assertion that Boot stays first and Board is not. No behaviour change. Related: board-layer-phaser-scene.
