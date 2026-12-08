---
status: done
added: 2026-11-30
---
# downloadReport test

Cover `downloadReport` in `src/game/app/download.ts` (node env, stubbed `URL.createObjectURL`/`revokeObjectURL`, fake anchor): filename `tte-desync-<seed>-side<n>.json`, click once, revoke only after the 10 s fake-timer delay.
