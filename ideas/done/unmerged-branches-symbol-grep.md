---
status: done
added: 2026-11-30
priority: low
sim: no
size: S
---

# unmerged-branches-symbol-grep

Follow-up to `unmerged-agent-branches-audit`. Method: `git diff main...<branch> --stat`, then `git grep` on main (05471d376) for the symbols or files the branch adds. Nothing was deleted, merged or touched; branch names are `worktree-agent-<id>...`.

| Branch | Adds | Found on main | Verdict |
|---|---|---|---|
| a79d6a321 | `remint` arg on `ticket()`, 401 stops resume, `SESSION_SKEW_MS` | `remint` and the 401 resume stop are in online-client.ts; `SESSION_SKEW_MS` (expire cached session 60 s early) is absent | merged-equivalent except the skew margin: still worth queueing as an S slice (netcode, sim no) |
| a9c4218f1 | `chatReport` button, `reportPeerLines`, mute-all in online-chat.ts | `chatReport`, `reportPeerLines`, `mountReportButton` on main; dom test covers it | superseded (different wiring, same feature) |
| aaccd8d3e | idea-file edits only (epics, snag findings) | idea files since rewritten | superseded |
| af73c15db | hard-corner-release idea files | `ideas/done/hard-corner-release.md` on main | superseded |
| ad732eb3e | re-split of ui screens (settings, key-bindings, game-master, ...) | `settings-sections.ts` split landed differently; `merge-ui-screen-splits` is in ideas/done | superseded, do not merge (would conflict with later splits) |
| a29ec47bc | `pool:check --next` candidates, `--release` | `--release` in pool-check.ts, test-candidate scan in pool-check-next.ts | merged-equivalent |
| a71d6a1b4 | `pool:check --release` | pool-check.ts header documents `--release <slug>` | merged-equivalent |
| a2e93d7ef | `tools/ci/load-delta.ts` | file absent; the idea shipped `always5-metrics.ts launch` instead | superseded |
| aa6a3a3fd | e2e short lane `cpu-short` | `cpu-short` in e2e-route-remote.ts, `e2e-route-queue-short.test.ts` | merged-equivalent |
| aadd5c7a3 | coord:show flake top 3 | `flakeBlock` in coord-state.ts | merged-equivalent |
| aae75325b | blocker per skipped idea | `blockerOf`, `blockerLines` in pool-check-next.ts | merged-equivalent |
| ab30d87fe | coord:show builders with uncommitted or 0-ahead work | `aheadOfMain` in coord-state.ts (other wording) | merged-equivalent (weak match; keep branch until `coord:show` output is eyeballed) |
| af2a012cb | log slow merge:queue checks, show lock holder | `slowCheckLine`, `lockedMessage` in merge-queue-pure.ts | merged-equivalent |
| af350c9b7 | `worktree:prune --min-age` | `--min-age` in worktree-prune.ts | merged-equivalent |
| a163e9c42 | `tools/ci/low-pass-ideas.ts` | absent; `flake-idea.ts` and `flake-idea.test.ts` ship the same feature | superseded |

Result: 1 still worth queueing (the `SESSION_SKEW_MS` slice of a79d6a321), 6 superseded, 8 merged-equivalent. All 14 others are drop-branch candidates for the coordinator; locked worktrees were not touched.
