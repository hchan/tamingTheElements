---
status: done
added: 2026-12-12
priority: low
---

# e2e-slowest-missing-file-exit-2

Verified by scout 8 (read and run with no side effects).

- **Files:** tools/ci/e2e-slowest.ts, tests/repo/e2e-slowest.test.ts
- **Goal:** `--from nope.json` crashes with an ENOENT stack from readFileSync (line about 45), exit 1; invalid JSON would too. Print `e2e-slowest: cannot read <path>: <reason>` on stderr and exit 2. Optionally make --help exit 0 instead of 2.
- **Test:** add a spawn case with --from .scratch/does-not-exist.json: status 2, stderr has the file name, no 'at readFileSync'; existing parseTop/parseFrom cases stay green.
- **Acceptance:** the new test fails before the change and passes after; the tool's existing tests stay green; no src/core edits.
