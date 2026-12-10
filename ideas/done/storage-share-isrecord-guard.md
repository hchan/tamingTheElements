---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share the storage isRecord guard

export-import.ts and local-save-store.ts each repeated the object-not-null-not-array check. Export `isRecord` from save-store.ts and use it in both. Platform stays a leaf (no core isRecord).
