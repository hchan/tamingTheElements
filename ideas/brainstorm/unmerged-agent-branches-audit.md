---
status: idea
added: 2026-11-29
priority: low
sim: no
size: S
---

# unmerged-agent-branches-audit

Audit of the 61 local worktree-agent-* branches not merged into main (full table: .scratch/unmerged-audit.md in the audit worktree). 29 are already on main, 19 are stale or superseded; these 13 still carry work not on main. Branches were not deleted or moved. Conflicting ones need a rebase by hand before `mq-add` (a builder, not the queue).

## Still wanted

- `worktree-agent-a0eb6397bf66c723a`: Show replay clock beside tick counter in viewer (replays-and-training). replay clock beside tick counter not on main (replay-viewer shows only tick n / total); conflicts in ideas file only likely.
  `sh ~/claudetmp/mq-add.sh worktree-agent-a0eb6397bf66c723a ""`
- `worktree-agent-a24316d798b05c817`: Show a cosmetic title earned from chapter progress on the objectives screen (wow-rewards-and-titles). no earned title on objectives screen on main (only a progress note, 881beb35c); merges clean.
  `sh ~/claudetmp/mq-add.sh worktree-agent-a24316d798b05c817 ""`
- `worktree-agent-a3b9e22e6b98477af`: Nightly fix: keep the full prep failure text in status and log. main still truncates prep failure to last 2 lines / 300 chars (nightly-fix-prep.ts:104); branch keeps full text; merges clean.
  `sh ~/claudetmp/mq-add.sh worktree-agent-a3b9e22e6b98477af ""`
- `worktree-agent-a3f19f0b0680abe80`: Nightly push: say 'older than origin/main' when the tested run is already contained, not 'not an anc. main still says "origin/main is not its ancestor" (nightly-push.ts:305); wording fix merges clean (small).
  `sh ~/claudetmp/mq-add.sh worktree-agent-a3f19f0b0680abe80 ""`
- `worktree-agent-a4c1edc62124b0061`: Hero-sd tooling: v3 block-in variants, paint knobs and promote, border-keyed cut (Brazgor bull). tools/assets/hero-sd absent on main; 3.3k line tooling, 2 commits, conflicts in REPO-MAP and .gitignore: needs rebase by hand.
  `sh ~/claudetmp/mq-add.sh worktree-agent-a4c1edc62124b0061 ""`
- `worktree-agent-a6118e8dd00d5cd44`: Ease walk phase to stride boundary on stop (smoother-fighter-movement). walk phase ease-to-stride on stop not on main (locomotion.ts); conflicts in pose-layer.ts, rebase.
  `sh ~/claudetmp/mq-add.sh worktree-agent-a6118e8dd00d5cd44 ""`
- `worktree-agent-a93cc8864de462ab4`: Echo idle afterimage: pure echoGhostDue + FlashGate-limited ghost in pose layer (IA10). Echo idle afterimage (IA10) not on main; conflicts in pose-layer.ts, rebase.
  `sh ~/claudetmp/mq-add.sh worktree-agent-a93cc8864de462ab4 ""`
- `worktree-agent-aa1cc4da64ef1af1e`: QA heroes 1: idea for flaky results-teardown pageerror. idea file qa-hero-all-results-teardown-null-pageerror absent on main; clean idea-only merge.
  `sh ~/claudetmp/mq-add.sh worktree-agent-aa1cc4da64ef1af1e ""`
- `worktree-agent-aa39d223c5f975de9`: Make swap-feedback, announceEarlyTag, runLineFor follow the local side (online-p2-hud-side). online P2 side for swap feedback / early tag / run line not on main (arena-feeds still takes no local side); merges clean.
  `sh ~/claudetmp/mq-add.sh worktree-agent-aa39d223c5f975de9 ""`
- `worktree-agent-aad8861e844db4857`: Procedural fx for talon rake, hurl rock, lure orb and hoof crash (stuck-fx-procedural). procedural fx for talon rake, hurl rock, lure orb, hoof crash not in src/game/fx on main; conflicts in ability-aura and Arena.ts, rebase.
  `sh ~/claudetmp/mq-add.sh worktree-agent-aad8861e844db4857 ""`
- `worktree-agent-aaf2418798d1ace1e`: Design and findings for backline support abilities, sliced follow-ups (backline-support-abilities). support-bench-heal/hud/entry-boost and partner slices absent on main; idea-only, conflicts in epic/in-progress files.
  `sh ~/claudetmp/mq-add.sh worktree-agent-aaf2418798d1ace1e ""`
- `worktree-agent-ac170198d00c138c3`: QA rerun 2 (heroes 13-24): five defect ideas. ideas qa-hero-hyalia-results-buttons-below-720p-fold and morblass ko-collapse absent on main; idea-only, merges clean.
  `sh ~/claudetmp/mq-add.sh worktree-agent-ac170198d00c138c3 ""`
- `worktree-agent-af1799fcf4a855a72`: idle auras: earth distinct from fire, dark dust pall halo and ochre seam (IA9). IA9 idle auras (earth vs fire, dust pall halo) not on main; idle-halo.ts absent; conflicts, rebase.
  `sh ~/claudetmp/mq-add.sh worktree-agent-af1799fcf4a855a72 ""`

## Rebase pass (2026-11-29, re-apply attempt on current main)

Tried the seven "needs a rebase" branches by `git diff main...<b>` and cherry-pick. Result: nothing left to port; the audit's "not on main" calls were stale.

- `a0eb6397bf66c723a` (replay clock): already on main (`formatReplayClock` in replay-viewer.ts and its test). Cherry-pick conflicted only in the ideas file and would have duplicated the function. Done, branch can be dropped.
- `a6118e8dd00d5cd44` (walk ease to stride): already on main (`settlePhase` in locomotion.ts, imported by pose-layer.ts). Done.
- `a93cc8864de462ab4` (echo idle afterimage, IA10): already on main (`echoGhostDue` in idle-motif.ts, used by pose-layer.ts). Done.
- `aad8861e844db4857` (procedural fx rake, rock, lure, hoof): already on main (`RAKE_SPRITE`, `LURE_SPRITE`, `lureOrb` in src/game/fx). Done.
- `af1799fcf4a855a72` (idle auras, IA9): already on main (`idle-halo.ts` and its test exist). Done.
- `aaf2418798d1ace1e` (backline support design): the support-* slice ideas already exist on main; only epic/in-progress wording differs. Nothing to port.
- `a4c1edc62124b0061` (hero-sd tooling): partly on main (blockin.py, cut.py, briefs). Missing: `paint.py` (358 lines), `run-night.sh`, and a few blockin.py/test lines. Art tooling, owned by the art GPU session; left for it. Not sim-blocked.

No src/core, golden or sim-data branch was among them. Remaining real work: only the hero-sd `paint.py` / `run-night.sh` delta (art session).
