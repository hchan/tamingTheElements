---
status: idea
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

## Remaining

- hero-sd delta above (`worktree-agent-a4c1edc62124b0061`).
- `git branch --no-merged main` listed 216 branches at first audit (see the refresh above for 224; 173 then with a `git cherry` `+` line, 43 with none, i.e. likely merged by content). Only the 13 above were verdicted; the rest (worktree-agent-*, wt-gap-*, wt-idea-*, wt-long-*, wp-*, and named branches) need the same marker-grep pass, ideally by a small script that lists each branch's changed files and checks them against main. Many `wt-*` branches are two days old and may be queue leftovers. Do not close this idea until that pass is done.
