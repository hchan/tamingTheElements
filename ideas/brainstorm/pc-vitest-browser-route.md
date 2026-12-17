---
status: idea
added: 2026-12-16
priority: medium
sim: no
size: M
---

# Route `pnpm test:browser` (vitest `--project browser`) to the PC

Owner approved a PC route for `tests/browser/determinism.browser.test.ts` (chromium, firefox, webkit). Today `tools/ci/offload-routes.json` has `test:browser` on the Mac and `buildSpec` in `tools/ci/e2e-route-remote.ts` only builds playwright and e2e-flake jobs.

## Blocked: owner action first (found 2026-12-16)
Nothing in the repo or `pnpm pc:probe` says the PC has Firefox and WebKit installed. docs/TESTING.md says e2e uses chromium only, and `playwright install chromium firefox webkit` is documented only as a one-time local step. `pc:probe` reports load, RAM, disk, GPU and lanes, not engines. The builder did not check by hand over ssh and did not install anything (WP rule: no hand ssh).

Owner steps, on the PC clone (WSL Ubuntu), run by the owner:
1. `corepack pnpm exec playwright install chromium firefox webkit`
2. `corepack pnpm exec playwright install-deps firefox webkit` (system libraries; needs sudo)
3. Confirm with a one-off headless launch of each engine (or `corepack pnpm exec vitest run --project browser` in that clone).
4. Reply or flip this idea to `planned`, so a builder can continue.

## Build plan (after the owner action)
- New job kind `vitest-browser`: command `corepack pnpm exec vitest run --project browser`, env without `TTE_E2E_RETRIES`, lane `short` (or `unit`; decide by measured time), `preflight: true` (frame check is irrelevant to vitest; set false if the job spec allows).
- Router: accept the kind (`tools/ci/e2e-route-args.ts` Kind, `buildSpec`, `pickLane`), PC only, no Mac fallback, exit 94 when the PC is down; print `e2e ran on: PC (...)`.
- `tools/ci/offload-routes.json`: `test:browser` placement `pc` (no fallback); update `tests/repo/offload-routes.test.ts` (it pins `test:browser` to mac today).
- Repo test (fails without the change): `buildSpec` for the new kind yields the vitest command, and the routes file lists `test:browser` as `pc`.
- Docs: docs/TESTING.md "Routing e2e to the PC" and the `pnpm test:browser` row.
