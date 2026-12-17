---
status: in-progress
added: 2026-12-17
priority: low
---

# pool:check keeps the sim claim across slices of one chain

After a slice merges, pool:check releases claims of the merged slug, dropping the single sim slot while the next slice of the same chain (assist-hittable T1 to T2) still needs it; it had to be re-claimed with `--launched`. Keep the sim claim when the idea file names a successor slice of the same chain.

**Acceptance:** a chain's sim claim survives its slice merge until the last slice; test in tests/repo or tools/ci.
