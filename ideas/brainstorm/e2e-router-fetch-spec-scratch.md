---
status: idea
added: 2026-12-02
sim: no
size: S
---

# e2e router: fetch the `.scratch/<dir>` a routed spec writes

## Problem

`pnpm e2e -- tests/e2e/chat-screenshot.spec.ts` ran on the PC, exited 0 and returned no PNG. The spec writes to `.scratch/chat-screenshot-verify/` (tests/e2e/chat-screenshot.spec.ts:17). The job's fetch list is built in `buildSpec` (tools/ci/e2e-route-remote.ts:133) from only `--pc-fetch` paths (tools/ci/e2e-route-args.ts:60), the flake summary and the SHOT_DIR job dir. Nothing prints when a spec's own `.scratch/` output is left on the PC, so a visual check silently has nothing to look at. Other specs with the same shape: tests/e2e/team-stack-text-size.spec.ts:6, tests/e2e/tour-tile-name-size.spec.ts:5, tests/e2e/first-run-hint.spec.ts:157.

## Proposed fix

A small helper `tools/ci/e2e-route-fetch-dirs.ts` reads the selected spec files (the positional args ending `.spec.ts`) and returns the literal `.scratch/<name>` paths they mention (minus `.scratch/pc-shots` and `remote-e2e`). `prepare` (tools/ci/e2e-route-remote.ts:264) adds them to `p.fetch`. The PC job copies only paths that exist (tools/ci/pc-job.ts:236), so an unused literal costs nothing.

## Test

tests/repo/e2e-route-fetch-dirs.test.ts: the chat-screenshot spec source yields `.scratch/chat-screenshot-verify`; pc-shots and remote-e2e are dropped; non-spec args are ignored.
