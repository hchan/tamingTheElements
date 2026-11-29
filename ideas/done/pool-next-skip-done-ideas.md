---
status: done
added: 2026-11-29
sim: no | size: small | blocked-by: none
---

# pool:check --next must skip ideas already in ideas/done/

`pnpm pool:check --next` printed candidates whose idea files are in `ideas/done/`: delete-split-main-css-script, nightly-push-tested-commit-too-old and per-hero-ability-tutorials. Skip any candidate whose slug exists under `ideas/done/` (see `tools/ci/pool-check-next.ts`). Acceptance: a unit test with a done slug that is not listed.

## Done 2026-11-29

Evidence: `--next` already hid slugs with a file in `ideas/done/` once the brainstorm copy was gone. Remaining leaks: a brainstorm file with `status: done` front matter in `launchableIdeas` (pool-check-next.ts, now skipped; also feeds `--ideas`) and cwd-relative `existsSync` for the done-file check (now relative to the repo toplevel). Test: tests/repo/pool-next.test.ts "skips a done-dir slug and an idea whose front matter says status: done" fails without the change.
