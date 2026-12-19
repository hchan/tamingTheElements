# Claude Code setup

What lives in `.claude/` and how to use it. `tests/repo/claude-setup.test.ts` pins the frontmatter of every agent and skill
and checks that each `pnpm` script and repo path they mention exists, so this setup cannot drift from the repo.

## Settings and hooks

`.claude/settings.json` allows every Bash command, denies reading `war/WEB-INF/user.properties` (the old credentials file, now only in git history and the legacy tag) and `.env*` files, and denies
`rm -rf /*` and piping curl into a shell. Hooks:

| Hook | Event | Behaviour |
|---|---|---|
| `.claude/hooks/pre-push-local-ci.sh` | `PreToolUse` on Bash | Before a real `git push` (parsed by `push-match.mjs`: `git -C dir push`, `cd x && git push` and chains are seen, heredocs, grep and `stash push` are not), runs `gate:commit --hook` (no longer `gate:push --verify`, owner 2026-11-20) under a time budget; a failure blocks the push. A push chained after a HEAD-moving command (merge, commit) is blocked: push in its own call. It fails open only when node or pnpm is missing. Commits are never touched. |
| `.claude/hooks/pre-tool-pc-guard.sh` | `PreToolUse` on Bash | Blocks hand-made ssh/scp/rsync/wsl/pueue calls to the GPU PC (use `pnpm gpu:*`, `pnpm e2e*`, `pnpm pc:probe`); `TTE_PC_GUARD=warn` downgrades to a warning. Fails open without jq, git or an alias. |
| `.claude/hooks/reject-bare-sleep-loops.mjs` | `PreToolUse` on Bash | Rejects bare shell sleep loops (see `.claude/rules/wait-loops.md`). |
| `.claude/hooks/stop-agent-pool.sh` | `Stop` | Opt-in coordinator hook that keeps the builder pool full; does nothing unless `.claude/agent-pool.on` exists or `TTE_AGENT_POOL=1`. |

Commits and pushes still happen only when the user asks (see `CLAUDE.md`).

## Agents (`.claude/agents/`)

Reviewers are read-only (tools: Read, Grep, Glob, Bash) and end with a severity-graded report (Blocker, Major, Minor, Nit) and a
verdict. Judgment-heavy agents use `opus`, mechanical ones `sonnet`.

| Agent | Model | Use for |
|---|---|---|
| `code-reviewer` | see file | TypeScript, config, script, Phaser scene, DOM UI and CI changes |
| `determinism-reviewer` | opus | `src/core` against `docs/DETERMINISM.md` |
| `docs-reviewer` | see file | Markdown and `.claude` files |
| `test-reviewer` | sonnet | Tests, flakiness, `it.fails` discipline, coverage |
| `netcode-reviewer` | opus | Net, rollback and replay code (reviews `src/core/net`) |
| `perf-budget-reviewer` | sonnet | Bundle size, per-tick allocation, asset weight |
| `a11y-ux-reviewer` | opus | Menus, keyboard, contrast, touch, viewport |
| `asset-pipeline-reviewer` | sonnet | `tools/assets`, `public/assets`, manifest |
| `parity-verifier` | opus | `docs/PARITY.md` rows against their tests (runs the parity test and `test:legacy`) |
| `gameplay-balance-analyst` | sonnet | `pnpm sim:match` and `pnpm balance:compare` deltas |
| `repo-score` | opus | 0-5 score per category from commands actually run (read-only) |
| `art-director` | sonnet | Approves or rejects candidate art before it enters `public/assets` (not code, sim or balance) |
| `small-planner` | sonnet | Read-only planner for one narrow question (about 12 files) |
| `wp-implementer` | see file | Implements one work package (writes files; makes one local commit in its worktree, never pushes) |

## Skills (`.claude/skills/<name>/SKILL.md`)

Invoke with `/<name>`. Skills marked user-only set `disable-model-invocation: true`.

| Skill | What it does |
|---|---|
| `/e2e-test` | Playwright specs in `tests/e2e` |
| `/add-character`, `/add-ability` | Guided additions to the sim data; need design approval; user-only for add-character |
| `/mermaid` | Rendering rules for diagrams in docs |
| `/status` | Git, CI and open items |
| `/list-table-of-last-gate-commits` | Table of the last N green gate commits with times, machine, behind-main and nightly use |
| `/list-table-of-last-e2e-commits` | Table of the last N nightly e2e runs with times, state, failed/flaky counts, machine and behind-main |
| `/play-local` | Run the game locally (dev server or preview) with the useful URL flags |
| `/progress-of-ideas-getting-done-and-merges` | Table of merges and ideas moved to done per hour, plus idea-folder counts |
| `/push-to-main-and-deploy-if-green` | Push tested local main and start the Pages deploy only when the full gate is green |
| `/careful-cleanup-of-4060-files-tte` | Dry-run inventory of files this session made on the GPU PC; removal only on owner confirmation |
| `/list-table-of-push-status` | One table row per commit: PC gate, nightly e2e, pushed or not, blocker, behind-main |

## Workflow

Headless matches, balance deltas and replay checks are plain `pnpm sim:match`, `pnpm balance:compare` (never `balance:record` without a design decision) and `pnpm exec vitest run --project core src/core/replay`; there are no wrapper skills.

`.claude/workflows/full-review.js` runs the domain reviewers in parallel over the diff against a base ref (default `main`;
args `base` and `only`), then one adversarial verifier per finding, and returns confirmed and refuted findings sorted by
severity. A workflow has no filesystem access; the caller reports the result. The test wraps the script in an async function
and compiles it to prove it parses.

## Adding an agent or skill

Create the file, give it the required frontmatter (`name` equal to the file or folder name, `description` saying when to use
it and what it is NOT for, `tools` and `model` for agents), mention only commands and paths that exist, then run
`corepack pnpm exec vitest run --project repo tests/repo/claude-setup.test.ts` and add a row above.
