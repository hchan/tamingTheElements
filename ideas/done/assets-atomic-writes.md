---
status: done
added: 2026-12-13
priority: low
---

# Atomic writes in the asset tools

`pack-sheets.ts` wrote the committed manifest first, then PNGs one by one; `bake-rig.ts` wrote frames and the lock in a plain loop. A crash or
ENOSPC mid-loop left truncated files or a manifest/lock that disagreed with the PNGs. Both now use `tools/assets/write-atomic.ts`
(`<path>.tmp` then rename, temp removed on failure) and write the manifest or lock last. Output bytes are unchanged. Test:
`tests/repo/assets-atomic-writes.test.ts`.
