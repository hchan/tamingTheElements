# Taming the Elements

[![CI](https://github.com/hchan/tamingTheElements/actions/workflows/ci.yml/badge.svg)](https://github.com/hchan/tamingTheElements/actions/workflows/ci.yml)
[![Pages](https://img.shields.io/badge/pages-live-brightgreen)](https://hchan.github.io/tamingTheElements/)

A real-time elemental arena game. Pick an elemental and fight. The older story mode is not on the main menu (open it
by adding `#newGame` to the address): there you fight in a 1280x720 arena, gain XP, snag weakened opponents into your
garrison (from chapter 2), swap garrison members mid-battle, and chapter 4 ends with the Eternal Void boss.

**[Play it in your browser](https://hchan.github.io/tamingTheElements/)**

## The game

- **Four elements** plus void. Fire beats air, air beats earth, earth beats water, water beats fire (x1.25 damage; the
  reverse is divided by 1.25). Void is neutral.
- **24 playable heroes**, each with its own abilities. Full tables are in [docs/GAME-DESIGN.md](docs/GAME-DESIGN.md).
- **Snag** unlocks in chapter 2; the Eternal Void cannot be snagged.
- **Four chapters** with XP caps and objectives (chapter 5 is post-game).
- **World Tour and Versus**: the main menu has five entries: World Tour, Versus, Online, Settings, Help. World Tour also has a Challenges button: Daily Challenge, Survival and Ladder. Versus is a faster, flashier ruleset against the AI, 1v1 or a 2v2 or 3v3 tag team (hit-stop, stun
  and knockback, combos, a hyper meter and a super on X, gamepad RT or the on-screen Super button; in a tag team, tag with 9 (0 for the third hero in 3v3),
  gamepad LB (with the right stick held to a side for the third hero) or the Tag button). It never writes your save (no XP, snag
  or progress). **Two players on one computer**: on the picker set **Who plays** to *Two players, same screen* (3v3 by default; **Team** also offers 1v1 and 2v2; each player picks their heroes). Player 1 keeps the usual keys (W A S D or arrows, Space/Enter, E dash, Q guard (hold), X super, R weather, H charge, Z or 3 trap, V or Minus element ability, Equals cleanse, Backquote run (Tab also runs in a live match), rebindable on Key Bindings); Player 2 uses **I J K L** move, **U** attack, **O** second attack, **Y** dash, **N** guard (hold), **B** super, **T** weather, **G** charge, **M** trap, **Semicolon** element ability, **Quote** cleanse, **Slash** run, **Period** and **Comma** tag (fixed). A second gamepad drives Player 2 (the first drives Player 1). Pause (Shift-P), mute (Ctrl-M) and fullscreen (F) stay shared. In local two-player a key hint under the top HUD on the left fades 8 s after the fight starts, and Player 2 gets a small cooldown/Super readout in a row just above the action bar, on the left. **Giant heroes**: size trades speed for strength; Rokcore is a 2x giant (bigger box, more life and damage, harder to knock back, slower), 1x heroes are unchanged. Design and status: [docs/FUN-DESIGN.md](docs/FUN-DESIGN.md) (giants: section 2.25).

## Status

The game is being ported from a legacy Crafty.js version to Phaser 4 + TypeScript + Vite. The legacy game (`war/`) was
retired from the tree on 2026-11-10; it is preserved at the git tag `legacy-crafty-1.0` and can be restored as a parity
oracle with `pnpm oracle:restore` (see [docs/legacy/ARCHIVE.md](docs/legacy/ARCHIVE.md), [docs/PARITY.md](docs/PARITY.md)).

## Quickstart

Requires Node 22 (see `.nvmrc`) and corepack, which provides the pnpm version pinned in `package.json`.

```sh
nvm use              # reads .nvmrc
corepack enable
corepack pnpm install
corepack pnpm dev      # dev server (Vite)
corepack pnpm build    # typecheck, then production build into dist/
corepack pnpm preview  # serve the production build
```

## Scripts

Run as `pnpm <name>` (or `corepack pnpm <name>`).

| Script | What it does |
|---|---|
| `dev` | Vite dev server |
| `build` | `tsc -b` then `vite build` |
| `preview` | Serve the production build |
| `typecheck` | `tsc -b` |
| `lint` | ESLint over the repo |
| `test` | Vitest `core` and `repo` projects (unit, rules, guards, golden replay) |
| `test:legacy` | Vitest `legacy` project: integrity of the recorded legacy fixtures (the frozen parity evidence) |
| `oracle:restore` | Extract the legacy game from git tag `legacy-crafty-1.0` into the gitignored `.oracle/` (opt-in) |
| `test:oracle` | Vitest `oracle` project: characterization tests that execute the restored legacy sources in `node:vm` (skipped without `.oracle/`) |
| `test:browser` | Vitest `browser` project: cross-engine determinism check (runs via `tools/ci/browser-slot.ts`) |
| `e2e` | Playwright end-to-end tests through the router `tools/ci/e2e-route.ts run`: runs locally when no PC remote is configured; with one, PC only, never falling back to the Mac unless `TTE_ALLOW_MAC_E2E=1` |
| `e2e:pages` | The router's `pages` step: Playwright smoke test of the build served under the Pages subpath |
| `gate:fast` | Per-merge check (changed-file lint, typecheck, depcruise, dom, affected tests); see [docs/TESTING.md](docs/TESTING.md) |
| `gate:commit` | Full local gate before a push (risky changes, hourly PC run); see [docs/TESTING.md](docs/TESTING.md) |
| `depcruise` | dependency-cruiser layer boundaries for `src/` |
| `golden:record` | Re-record the golden replay after an intended sim change |
| `sim:match` | Headless AI-vs-AI matches for balance work |
| `sim:net` | Headless networked bot match over the fake lockstep link ([docs/NETCODE.md](docs/NETCODE.md)) |
| `fun:report` | Fun metrics of Arcade matches (round length, combos, race win rates); report only, see [docs/BALANCE.md](docs/BALANCE.md) |
| `balance:compare` / `balance:record` | Diff or re-record the balance baselines in `tests/fixtures/balance` (`--ruleset arcade`, `--team-size 2`) |
| `assets:build` | Copy manifest images and sounds from the restored legacy tree (`oracle:restore`) into `public/` |
| `docs:gen` | Regenerate the generated tables in `docs/GAME-DESIGN.md` |
| `format` | Placeholder, exits 1 ("not yet") |

## Project structure

Short version; the full map is [docs/REPO-MAP.md](docs/REPO-MAP.md).

| Path | Contents |
|---|---|
| `src/core/` | Deterministic simulation in plain TypeScript (no DOM, no Phaser) |
| `src/game/` | Phaser renderer, input, audio and app glue |
| `src/ui/` | DOM menus in vanilla TypeScript |
| `src/testing/` | Test-only helpers, including legacy stubs |
| `tests/` | Cross-cutting, legacy, browser, e2e and Pages tests plus fixtures |
| `tools/` | Asset, generator and match-runner tooling |
| `docs/` | Documentation, see [docs/README.md](docs/README.md) |
| `imgWorkArea/`, `visio/` | Art sources and design diagrams |

More docs: [art references](docs/ART-REFERENCES.md), [24-hero balance report](docs/BALANCE-24-REPORT.md),
[crowd-control animation audit](docs/CC-ANIMATION-AUDIT.md), [round pacing](docs/ROUND-PACING.md).

## Architecture

A fixed 50 Hz simulation in `src/core` owns all game state; Phaser only renders it and feeds input back as commands.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/DETERMINISM.md](docs/DETERMINISM.md).

```mermaid
flowchart LR
  Input[Keyboard input] --> Cmd[Commands]
  Cmd --> Core["src/core sim (50 Hz)"]
  Core --> View[RenderView and events]
  View --> Phaser["src/game (Phaser)"]
  Menus["src/ui (DOM menus)"] --> Phaser
```

## Testing

Vitest for unit, legacy characterization and browser determinism; Playwright for end-to-end. See
[docs/TESTING.md](docs/TESTING.md), the legacy parity checklist in [docs/PARITY.md](docs/PARITY.md) and the balance tooling
in [docs/BALANCE.md](docs/BALANCE.md).

## Deployment

GitHub Pages is rebuilt from `main` once a day (or on manual dispatch) after CI passes; pushes do not trigger it. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Contributing

Trunk-based development with small branches ([docs/BRANCHING.md](docs/BRANCHING.md)). See
[CONTRIBUTING.md](CONTRIBUTING.md) for the checks to run and the Definition of Done. Agent rules are in
[CLAUDE.md](CLAUDE.md). Security reports: [SECURITY.md](SECURITY.md).

## License

To be decided. No license file exists yet.
