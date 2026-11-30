---
status: done
added: 2026-11-29
priority: low
sim: no
size: S
---

# unmerged-agent-branches-audit

Audit of local branches not merged into main. Branches and worktrees are never deleted by this audit.

## Re-check 2026-11-29 (the 13 branches the first audit listed)

Method: `git cherry`, `git diff main...<b>`, and a grep for each branch's marker symbol or file on main. `git cherry` alone is unreliable here (patch ids change when a change lands by conflict-resolved merge), so the content grep decides.

| Branch (worktree-agent-...) | Last commit | Verdict | Action |
|---|---|---|---|
| a0eb6397bf66c723a (replay clock) | 21 h | merged by content (`formatReplayClock` in replay-viewer.ts and test) | drop branch |
| a24316d798b05c817 (earned title on objectives) | ref gone | merged (cda578252) | none |
| a3b9e22e6b98477af (full prep failure text) | ref gone | merged (a0434f962, nightly-fix-prep.ts `stepWhy` keeps 2000 chars) | none |
| a3f19f0b0680abe80 ("older than origin/main" wording) | ref gone | merged (nightly-push.ts now says "older than origin/main") | none |
| a4c1edc62124b0061 (hero-sd tooling) | 2 weeks | still unmerged: `paint.py` and `run-night.sh` absent from tools/assets/hero-sd (blockin.py, cut.py, briefs are on main); art GPU session owns it | art session ports the delta, then drop branch |
| a6118e8dd00d5cd44 (walk ease to stride) | 32 h | merged by content (`settlePhase`) | drop branch |
| a93cc8864de462ab4 (echo idle afterimage IA10) | 8 days | merged by content (`echoGhostDue`) | drop branch |
| aa1cc4da64ef1af1e (QA teardown pageerror idea) | ref gone | merged (idea qa-hero-all-results-teardown-null-pageerror on main) | none |
| aa39d223c5f975de9 (online P2 side feedback) | ref gone | merged (f7da31782, 4de69d112) | none |
| aad8861e844db4857 (procedural fx rake/rock/lure/hoof) | 10 days | merged by content (`RAKE_SPRITE`, `LURE_SPRITE` in src/game/fx) | drop branch |
| aaf2418798d1ace1e (backline support design) | 34 h | merged by content (support-* slice ideas on main; only epic wording differs) | drop branch |
| ac170198d00c138c3 (QA rerun 2 defect ideas) | ref gone | merged (hyalia and morblass ideas on main) | none |
| af1799fcf4a855a72 (idle auras IA9) | 8 days | merged by content (`idle-halo.ts` and test) | drop branch |

Result: 12 of 13 are on main; only the hero-sd `paint.py` / `run-night.sh` delta (art tooling, not sim) remains.

## Refresh 2026-11-29 (second pass, main fc7a41df3)

Re-ran `git merge-base --is-ancestor` and `git cherry` on the 7 branches whose refs still exist. None is an ancestor of main (each carries 1-2 `+` cherry lines because they landed by conflict-resolved merge or rewrite), so the content grep stays the deciding check and was repeated on main: `formatReplayClock`, `settlePhase`, `echoGhostDue`, `RAKE_SPRITE` (src/game/fx/ability-aura.ts) and `idle-halo.ts` are all present. Verdicts unchanged: 6 content-merged (drop-branch candidates: a0eb6397, a6118e8d, a93cc886, aad8861e, aaf24187, af1799fc), 6 already closed (refs gone), and a4c1edc6 still unmerged (`paint.py`, `run-night.sh` missing from tools/assets/hero-sd on main). The 6 drop candidates were NOT deleted (owner rule: this audit deletes nothing).

Count drift: `git branch --no-merged main` now lists 224 (was 216): 181 with a cherry `+` line, 43 with none.

## Remaining (superseded by the 2026-11-30 pass below)

- hero-sd delta above (`worktree-agent-a4c1edc62124b0061`).
- `git branch --no-merged main` listed 216 branches at first audit (see the refresh above for 224; 173 then with a `git cherry` `+` line, 43 with none, i.e. likely merged by content). Only the 13 above were verdicted; the rest (worktree-agent-*, wt-gap-*, wt-idea-*, wt-long-*, wp-*, and named branches) need the same marker-grep pass, ideally by a small script that lists each branch's changed files and checks them against main. Many `wt-*` branches are two days old and may be queue leftovers. Do not close this idea until that pass is done.

## Pass 2026-11-30 (main 8c2d23bb2): all 68 unmerged `worktree-agent-*` branches

Method (script in the audit worktree `.scratch/u/a.sh`): per branch, commits ahead, `git cherry` `+` lines, files changed vs the merge-base and how many of those files still differ between the branch tip and main (`nd`; 0 means merged by content), whether a worktree is checked out on it (`wt1`), and whether the tip's subject appears in `git log main` (`title`). Nothing was deleted, merged or touched; worktrees were only listed.

Counts: 68 branches, all 1-7 commits ahead. 37 have a worktree checked out (most under 36 h old, treated as running or recent agents: do not touch). 31 have none.

Verdicts for the 31 without a worktree:

| Verdict | Branches (worktree-agent-...) |
|---|---|
| merged by content or title (`nd`=0 or subject on main): drop-branch candidates | a0a4aaf7f (nd 0), af6da07c1 (nd 0), a24d75af4 (Wispera scripts), a30e2c8b5, a40d6c47d, a6118e8dd, a89996387, a93cc8864, aad8861e8, ad4c42e12, afe0758f7, balance-echo-pax, plus the earlier drop list (a0eb6397b, aaf241879, af1799fcf) |
| tooling, subject not on main, likely landed under another merge title (verify with a marker grep before dropping) | a29ec47bc, a71d6a1b4, a2e93d7ef, aa6a3a3fd, aadd5c7a3, aae75325b, ab30d87fe, af2a012cb, af350c9b7, a163e9c42 (all about 35 h old) |
| worth a look before dropping | a79d6a321 (no guest re-mint on resume 401, 2 d), a9c4218f1 (chat report button wired to dock, 2 d), aaccd8d3e (epic link fix, idea files), af73c15db (hard-corner-release findings, ideas), ad732eb3e (ui screen helper re-split, 4 `+` commits, likely superseded by later splits) |
| art, owned by the art GPU session | a4c1edc62 (hero-sd paint.py / run-night.sh), a30bce08c (SDXL-Turbo portraits, 2 weeks) |

Findings:
- Zero branches are a clear queue-now win; the 5 "worth a look" ones need a marker grep by their owner before queueing (a79d6a321 and a9c4218f1 touch netcode and chat UI, grep their symbols on main first).
- The 37 worktree branches are live or recent agent work; revisit after `pnpm worktree:prune`, not by this audit.
- Drop candidates stay undeleted per the owner rule; the coordinator may delete them in one `git branch -D` pass.
