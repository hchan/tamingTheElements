---
status: done
priority: low
added: 2026-12-08
---
# Online rest store reads digits only

`restStore.read` in src/game/app/online-quick-model.ts parsed the stored deadline with Number(raw), so `0x10`, `1e3` and ' 5' counted as real deadlines. Accept digits only (ms timestamp) with Number.isSafeInteger, else NaN (cleared as corrupt).
