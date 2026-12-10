---
status: done
added: 2026-12-10
priority: high
---

# Full gate lints with no cache

Last night's push was blocked by lint errors at arcade-audio-cues.test.ts and arcade-audio-testkit.ts. `AudioManager.unlock()` became
`Promise<void>`, and the unchanged test files then had `no-floating-promises` errors that the eslint content cache (`pnpm run lint`) never rechecked.

Fix: in `tools/ci/gate.ts`, `gate:commit --full` and `--from-push` now run `eslint .` without `--cache` (`fullLintCommand()`); the changed-files path
keeps its cache. Test: `tests/repo/gate-full-lint-no-cache.test.ts`.
