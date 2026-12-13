---
status: done
added: 2026-12-13
priority: low
---

# browser-slot-port: a listen error counted as "port free"

`portFree` in `tools/ci/browser-slot-port.ts` treated every listen error except EADDRINUSE (for example EACCES) as free.
Now only a successful listen is free and only EADDRINUSE is busy; an unavailable ::1 (EADDRNOTAVAIL, EAFNOSUPPORT) still
counts as free (hosts without IPv6); any other error rejects, which `browser-slot` main reports and exits 2 (locks released
by its `finally`). Test: `tests/repo/browser-slot-port-error.test.ts` (fake server seam).
