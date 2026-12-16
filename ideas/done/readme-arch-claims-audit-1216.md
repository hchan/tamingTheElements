---
status: done
added: 2026-12-16
sim: no
priority: low
---

# README, architecture, parity and legacy doc claims audit

Checked every backticked path in README, ARCHITECTURE, PARITY and docs/legacy/*.md against `git ls-files` (all exist except retired `war/` paths and legacy `node-webkit.package.json`, which are legacy-tree names), every `pnpm` script in README against package.json (all match), and numbers/names in ARCHITECTURE against `state.ts`, `step.ts`, `commands.ts`, `events.ts`, `fixed-step-driver.ts`, `replay/format.ts`, `idb-save-store.ts`, `flags.ts`, `presentation.dom.test.ts`, `main.ts`. PARITY.md is pinned by `tests/repo/parity.test.ts`; no stale prose found.

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| 1 | ARCHITECTURE: `SimState.rng` holds 7 streams | `state.ts`: 5 sim streams, agent streams outside | fixed |
| 2 | ARCHITECTURE: assist block "nothing reads or writes it during a tick yet" | `systems/arcade/assist.ts`, `assist-phase.ts` do | fixed |
| 3 | ARCHITECTURE: assist events 90..92 "nothing emits yet" | `assist.ts` emits all three | fixed |
| 4 | ARCHITECTURE: `noop` entries are reserved SYSTEMS slots | no `noop` in `step.ts` | fixed |
| 5 | ARCHITECTURE: `#arcade` offered only with Settings `arcadePreview` or `?ff=arcade` | `main.ts` registers the route unconditionally; README says opt-in is gone | fixed |
| 6 | ARCHITECTURE flags section: production opts into preview via `arcadePreview` | same | fixed |
| 7 | ARCHITECTURE: rotate hint `#rotateOverlay` on portrait phones | no such element; test pins it null | fixed |
| 8 | ARCHIVE: `war/` about 270 tracked files | `git ls-tree legacy-crafty-1.0` has 279 under `war/` (24.8 MB) | fixed |
| 9 | TODO-legacy: multiplayer "Planned" | Online lockstep exists (NETCODE.md) | fixed |

Left alone (checked, correct): MAX_ENTITIES 64, STATUS_SLOTS, F64/I32 field lists, HASH_INTERVAL 50, 250 ms / 5 steps driver caps, 5 IDB backups, 24 legacy scripts, 18-bit command mask, scene list, README script table, Node 22.
