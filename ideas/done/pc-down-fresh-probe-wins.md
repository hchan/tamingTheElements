---
status: done
sim: no
size: S
added: 2026-12-01
---
# A newer reachable probe overrides a stale PC-down flag

checkPcDown read the shared down flag before the probe cache, so a newer successful probe could never correct a stale
"down". Now a cache entry newer than the flag and not down wins, and a fresh probe in gate-pc-down rewrites the flag.

Done: tools/ci/gate-pc-down.ts (flag/cache timestamp compare, writeFlag after fresh probe), tests/repo/gate-pc-down.test.ts.
