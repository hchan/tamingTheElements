---
status: done
sim: no
size: S
added: 2026-12-08
---

# tools repo root share

Nine tools scripts each define their own repo root (`resolve(import.meta.dirname, '../..')`). Add `tools/repo-root.ts` exporting `repoRoot` and use it (keeping each file's local name via `import { repoRoot as root }`). Test: `tests/repo/tools-repo-root.test.ts`.
