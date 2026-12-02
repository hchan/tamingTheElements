---
status: idea
added: 2026-12-02
---

# Pin workflow script references

## Problem

The docs test covers only markdown. A renamed `package.json` script or moved `tools/...` file silently breaks a daily or dispatch-only workflow in `.github/workflows/*.yml`.

## Proposed fix

Add `tests/repo/workflow-script-refs.test.ts`: a small pure parser extracts every `pnpm <script>` (also `corepack pnpm [-s] <script>`, `pnpm run <script>`) and every `tools/...` or `scripts/...` path from the workflows. Each script must exist in `package.json` scripts (pnpm built-ins such as install, exec, dlx skipped) and each path must exist. Offenders are listed in the assertion message.

## Test

Passes on main. A fake yml string through the pure helper proves it reports a missing script and a missing path.
