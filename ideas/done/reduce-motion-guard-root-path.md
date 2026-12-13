---
status: done
added: 2026-12-13
priority: low
---

# Reduce-motion and console.log guards resolve src from the repo root

`reduce-motion-source-guard`, `waapi-reduce-motion-guard` and `no-console-log-in-src` used `readdirSync('src')`, which depends on the process
cwd. They now use `join(repoRoot, 'src')` from `./helpers/repo-root` like the other guards, keep relative `src/...` allowlist keys, and
assert the scan found more than 50 `.ts` files.
