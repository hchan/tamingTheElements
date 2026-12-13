---
slug: bake-source-pin-red
status: done
added: 2026-12-13
priority: medium
---

# Bake source pin red

write-atomic.ts gained a mode option (gpu-jobs-token-atomic-write); bake-rig.ts imports it, so the pin test went red. Added write-atomic.ts to the hashed list and re-recorded the pin. No pixel change, BAKE_VERSION unchanged.
