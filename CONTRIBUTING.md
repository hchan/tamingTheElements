# Contributing

Workflow details are in [docs/BRANCHING.md](docs/BRANCHING.md): trunk-based, one work package per branch cut from current
`main`, about 400 lines of code and under a day, unfinished work behind a default-off flag.

## Steps

1. Branch from current `main`.
2. Make small commits: imperative subject, blank line, then the body.
3. Run the checks before asking for review. The maintainer's default check is `pnpm check` (`ci:local --fast`: no
   browser). `pnpm gate:commit` is the automation's gate (scheduled jobs and risky changes). The full chain, browsers
   included:

   ```sh
   pnpm lint && pnpm typecheck && pnpm depcruise && pnpm test && pnpm exec vitest run --project dom && pnpm test:legacy && pnpm build && pnpm e2e
   ```

   `pnpm size:check` (after `build`) checks the structure of `dist/` (lazy Phaser and sim chunks, no test hook); there
   are no byte budgets, see [docs/PERFORMANCE.md](docs/PERFORMANCE.md).
   Or run `pnpm ci:local` (everything CI runs, with a summary; `--fast` skips browsers). The owner can deploy Pages without
   Actions via `pnpm deploy:pages` ([docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

   Also run `pnpm test:coverage` when you touch `src/core` (floors are enforced in CI). Never commit credentials; the
   secret scan, CodeQL and dependency audit are described in [docs/SECURITY-GATES.md](docs/SECURITY-GATES.md).

4. Open a PR using the template; merge with `git merge --no-ff` and subject `Merge <what it does> (<WP id>)`.

## Definition of Done

- Scope fits the size limit and the checks above pass.
- Tests are added or updated.
- The legacy game is retired (git tag `legacy-crafty-1.0`); restore it only with `pnpm oracle:restore` and never commit it.
- Feature flags are listed; docs touched by the change are updated.
- E2E specs wait on conditions (`__TTE__.settled()`, route changes, `waitForFunction`), never `waitForTimeout`. The test build never overwrites `dist/` (it goes to a per-checkout `tte-e2e-build` directory inside the checkout's git dir).
- Untrusted input (imported saves, replay files) goes through `src/core/save/validate.ts` or `src/core/replay/validate.ts` before use.

## Guard tests

These fail when a rule is broken (details in [docs/TESTING.md](docs/TESTING.md)):

- `tests/repo/repo-map.test.ts`: new directories must be listed in [docs/REPO-MAP.md](docs/REPO-MAP.md).
- `tests/repo/docs-tables.test.ts`: generated tables in `docs/GAME-DESIGN.md` match `pnpm docs:gen`.
- `tests/repo/links.test.ts`: relative markdown links resolve.
- `tests/repo/no-team-block-alias.test.ts`: `.team` versus `.teams` indexing.
- `tests/lint/core-bans.test.ts`: no `Date`, `Math.random` or transcendental `Math` in `src/core`.
- Golden replay and `pnpm test:browser`: re-record with `pnpm golden:record` only for an intended sim change, and bump
  `SIM_VERSION`.
