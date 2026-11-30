---
status: idea
added: 2026-11-30
priority: low
sim: no
size: S
---

# unmerged-agent-branches-audit (2026-11-30 refresh)

Local `worktree-agent-*` branches ahead of main and not merged, audited read-only (nothing deleted or merged). Base: local main at the time of the run (about 80 branches; the set shifts while builders finish).

Method: `git for-each-ref`, `git rev-list --count main..<b>`, `git cherry` (patch equivalence), slug search in `git log main`, reverse-apply of `git diff main...<b>`, branch age, and a manual content check (file or symbol on main) for old branches. `queue` means listed in `~/claudetmp/mq.queue`. `unknown` means the worktree is under 3 h old and its slug is not on main yet: unfinished or about-to-queue work that cannot be told apart. The previous audit (ideas/done/unmerged-agent-branches-audit.md) is the history.

Summary: 61 superseded (drop the branch when its worktree is retired), 17 unknown (work in flight), 1 orphan with value (hero-sd v3 tooling, a4c1edc62124b0061; idea hero-sd-v3-tooling-port), 1 discard (a24a54db327112ba8, 187-file stale idea sweep), 0 queue (the four queue entries merged during the run).

| Branch (worktree-agent-...) | Ahead | Subject | Verdict | Evidence |
|---|---|---|---|---|
| a00b9581fe4b3425b | 1 | Scout check classifies slugs via pool:check verdict, drops done/no-idea (scout-prefilters- | unknown | fresh worktree (37 min old), slug not on main: work in flight |
| a023b378d68c68113 | 1 | Per-state ambient sky tint colour (dynamic-weather phase 1) | superseded | dynamic weather phase 1 merged on main |
| a05113623bda3d691 | 1 | Scope weather secondary effects: findings, move to in-progress | superseded | idea already moved/closed in ideas/done on main |
| a0a4aaf7f6ca0603d | 1 | Kindrel cinderSprayLoop from approved r1012 body with CPU flicker strip (kindrel-cinder-sp | superseded | patch-equivalent on main (git cherry all -) |
| a0c596c0ce3fd9b47 | 1 | Fix responsive spec: Help now has 7 link chips (About added) (e2e-responsive-fix) | superseded | responsive spec green on main (responsive-spec-red-again) |
| a0eb6397bf66c723a | 1 | Show replay clock beside tick counter in viewer (replays-and-training) | superseded | slug on main (9 commits), branch idle 1488 min |
| a0fc5f3e8951f6bfc | 1 | Let water-stage terrain catch up before asserting stage (terrain-wraith-rerun-1130) | unknown | fresh worktree (42 min old), slug not on main: work in flight |
| a163e9c42bd502cd5 | 1 | Add low-pass-rate idea filer (auto-idea-low-pass-rate-three-nights) | superseded | slug on main (1 commits), branch idle 2172 min |
| a19549a3c8d17fb4b | 1 | Mark game master editor touched on focus so a late read cannot race fill (keyboard-save-in | unknown | fresh worktree (23 min old), slug not on main: work in flight |
| a24a54db327112ba8 | 1 | Sweep merged ideas from brainstorm to done (pool-check-stale-brainstorm-sweep) | discard | stale 187-file idea sweep, main has newer sweeps |
| a24d75af480fd8bbf | 1 | Add Wispera redo candidate scripts (local, art not swapped in) | superseded | tools/assets dir with the same scripts on main |
| a25e7ed3c11498d60 | 1 | Anchor Sky lesson locator in weather-d5-help spec (weather-d5-help-sky-lesson-red) | superseded | slug on main (3 commits), branch idle 1420 min |
| a29ec47bcd3314119 | 1 | pool:check --next lists launchable ideas, add --release (pool-check-next-lists-candidates, | superseded | slug on main (3 commits), branch idle 2145 min |
| a2e93d7ef3a5703bd | 1 | Add load1-per-launch estimator (launch-cap-measure-load-delta) | superseded | slug on main (2 commits), branch idle 2147 min |
| a30074ab134d33f1e | 1 | Note failed tutorial dodge-shot attempt on hud-avoid-sources (hud-avoid-sources) | superseded | slug on main (4 commits), branch idle 1497 min |
| a30bce08cbbd58da0 | 1 | Hero portraits: SDXL-Turbo img2img dark-fantasy re-paints (13 heroes, 1024 px, generator i | superseded | tools/assets dir with the same scripts on main |
| a30e2c8b556c7596c | 1 | Add training panel DOM view over the panel model (sf-training-mode) | superseded | patch-equivalent on main (git cherry all -) |
| a352c18c88bb5aed1 | 1 | Add owed-reruns ledger for specs committed unverified (pc-owed-reruns-ledger) | unknown | fresh worktree (37 min old), slug not on main: work in flight |
| a35d03978fdff36c1 | 1 | Hide the lobby name field above the arena in a live online match; spec names siblings abov | superseded | slug on main (2 commits), branch idle 1397 min |
| a3852740abaa0d8dc | 1 | Fix idea status for nightly-fix-worktree-low-disk | superseded | idea already moved/closed in ideas/done on main |
| a3b2d8295bdf7c8ac | 1 | Add turn-flip mid-flip e2e spec, UNVERIFIED: PC down (turn-flip-mid-shot-spec) | unknown | fresh worktree (48 min old), slug not on main: work in flight |
| a3cf82132d78f5a53 | 1 | Builders file their own follow-ups as ideas (builders-file-needs-checking) | superseded | slug on main (2 commits), branch idle 2182 min |
| a40d6c47dae1f856b | 1 | Terrain chips drawn as element-themed stone slabs (chamfered plate, fire cracks, water rip | superseded | slug on main (4 commits), branch idle 3239 min |
| a4666989106cd6b9e | 1 | coord:show queue-ready section (coord-show-queue-ready) | unknown | fresh worktree (34 min old), slug not on main: work in flight |
| a46c16fbb16c16721 | 1 | mq-add refuses an already-merged slug or overlapping test files (mq-add-refuse-merged-slug | unknown | fresh worktree (3 min old), slug not on main: work in flight |
| a4c1edc62124b0061 | 2 | Hero-sd tooling: v3 block-in variants, paint knobs and promote, border-keyed cut (Brazgor  | orphan | paint.py/gaps.py v3 delta absent from main hero-sd; idea filed |
| a4cc528245b297437 | 2 | Trim Versus heading at laptop heights so the 2v2 partner slot clears the bar (picker-bar-o | superseded | diff reverse-applies on main (already landed) |
| a4e0fe62aaa732aa5 | 1 | Test action-bar-slot-art pure parts (action-bar-slot-art-test) | unknown | fresh worktree (56 min old), slug not on main: work in flight |
| a4ee0ddf88567dba0 | 1 | nightly:status shows commits on main touching each failing test since the red sha (nightly | unknown | fresh worktree (11 min old), slug not on main: work in flight |
| a5d7e3f3ee04e0f83 | 1 | Note gpu-job-server hook already blocks; repo side complete (gpu-job-server) | superseded | slug on main (11 commits), branch idle 803 min |
| a6118e8dd00d5cd44 | 1 | Ease walk phase to stride boundary on stop (smoother-fighter-movement) | superseded | slug on main (5 commits), branch idle 2163 min |
| a64a1d4d584bb70a0 | 1 | merge:queue: run eslint on changed files under no-laptop-gates, refuse with exit 10 (merge | unknown | fresh worktree (25 min old), slug not on main: work in flight |
| a64bba046f615a097 | 1 | Add pc:probe --wait [minutes] (pc-probe-wait-flag) | unknown | fresh worktree (21 min old), slug not on main: work in flight |
| a71d6a1b4fac4940b | 1 | Add pool:check --release <slug> to drop a dead agent's claims (pool-check-release-flag) | superseded | slug on main (3 commits), branch idle 2165 min |
| a74f66decfe998324 | 1 | Settings: rename Display Size legend to Size, note menu density progress (menu-density-aud | superseded | slug on main (7 commits), branch idle 1480 min |
| a7721563088d2a2be | 1 | Help screen screenshot check at 1280x720 and 1920x1080 (help-shot) | superseded | slug on main (2 commits), branch idle 1608 min |
| a79d6a3219cd2b9bc | 1 | No guest re-mint on a resume 401, session skew margin (ws-client-backend-review-fixes) | superseded | slug on main (2 commits), branch idle 2264 min |
| a7f9e79151d908aa9 | 1 | Remove responsive.spec known-red entry; spec green on main (responsive-spec-red-again) | superseded | slug on main (6 commits), branch idle 1383 min |
| a80b00f9c3a299984 | 2 | Rescue stop easing from unmerged branch audit; record re-check (unmerged-agent-branches-au | superseded | slug on main (5 commits), branch idle 726 min |
| a82e0097c0fd7ec52 | 1 | Brighten Crimson Fire wedge and add its shot spec (crimson-fire-wedge-shot-check) | superseded | slug on main (2 commits), branch idle 1417 min |
| a893e75d937863d4c | 1 | mq-add refuses note-only diffs on closed ideas (mq-add-refuse-note-only-closed-idea) | superseded | mq-add note-only refusal on main (5ccccd9c0) |
| a89996387590f865d | 7 | Rebake Sindarosa with the approved silhouette; frame size per hero in the rig test (art-di | superseded | Sindarosa rebake and spec on main (same blob) |
| a9157ecfb9e104159 | 1 | Add defender-element debris to plain hits (qa-hit-feel ember/shard layer) | superseded | slug on main (1 commits), branch idle 1150 min |
| a93cc8864de462ab4 | 1 | Echo idle afterimage: pure echoGhostDue + FlashGate-limited ghost in pose layer (IA10) | superseded | slug on main (2 commits), branch idle 11850 min |
| a9c4218f1b430f263 | 1 | Wire chat report button and prefs into the dock (chat-wire-report-button) | superseded | slug on main (2 commits), branch idle 2294 min |
| a9cf3a819aa0d4b12 | 1 | Compact Versus option grid at laptop heights so the 2v2 partner slot clears the bar (picke | unknown | fresh worktree (49 min old), slug not on main: work in flight |
| aa6a3a3fda942a66f | 1 | e2e router: short lane via cpu-short queue with max-wait Mac fallback (e2e-queue-short-lan | superseded | slug on main (2 commits), branch idle 1936 min |
| aaccd8d3ef313dfb0 | 1 | Fix epic links to moved idea team-pair-synergy-more-seeds (ideas-status-fix2) | superseded | patch-equivalent on main (git cherry all -) |
| aad8861e844db4857 | 1 | Procedural fx for talon rake, hurl rock, lure orb and hoof crash (stuck-fx-procedural) | superseded | slug on main (2 commits), branch idle 14110 min |
| aadd5c7a3b6bcccc2 | 1 | coord:show prints the top 3 flakiest specs (coord-show-flake-ledger-top3) | superseded | slug on main (2 commits), branch idle 2264 min |
| aae75325b324818dc | 1 | pool:check --next prints blocker per skipped idea (pool-next-print-blockers) | superseded | slug on main (2 commits), branch idle 1283 min |
| aaf2418798d1ace1e | 1 | Design and findings for backline support abilities, sliced follow-ups (backline-support-ab | superseded | slug on main (1 commits), branch idle 2276 min |
| ab0ca61ee207a69cc | 1 | Add fixed-tick hit burst shots (streak fan, hit-stop, shake); unverified, arena never read | superseded | slug on main (10 commits), branch idle 1239 min |
| ab16448247e350394 | 1 | Split long functions in ability-aura-view (split-ability-aura-view) | superseded | split landed on main via another branch (idea in done) |
| ab2e6f7161fe341af | 1 | Record fix-prep error text; report stale green run in second chance (nightly-fix-prep-reas | superseded | slug on main (2 commits), branch idle 498 min |
| ab30d87fe270a3598 | 1 | coord:show lists builder worktrees with uncommitted or 0-ahead work (coord-show-uncommitte | superseded | slug on main (4 commits), branch idle 2148 min |
| ab6853bd7a5837527 | 3 | Type deps-guard test imports for lint (deps-guard-gate-commit) | unknown | fresh worktree (58 min old), slug not on main: work in flight |
| ab6d33d0a156462a6 | 1 | pc:gate status: parse failing tests from [stage]-prefixed logs (pc-gate-status-failing-tes | unknown | fresh worktree (24 min old), slug not on main: work in flight |
| abf2e6c7122098161 | 1 | Wire Bonus Stage into World Tour after every third win (sf-bonus-stages-wiring) | superseded | slug on main (2 commits), branch idle 1281 min |
| ac1a5ad64e3fc4f9b | 1 | Split online-quick.ts into controller, events and shell (split-online-quick) | superseded | split landed on main via another branch (idea in done) |
| ac64921770c4fc6b2 | 1 | Close main-bar-p2-mirror: decided not to mirror, pinned by test | superseded | idea already moved/closed in ideas/done on main |
| ac81311d8a7a02c97 | 1 | Show Boulder Roll path marker at cast (view only) | superseded | slug on main (57 commits), branch idle 1606 min |
| ace01afcbad10fe16 | 1 | Draw bench support markers on bench chips (support-bench-hud) | superseded | slug on main (2 commits), branch idle 638 min |
| ace710acd4ac4c822 | 1 | pool:check --next labels each blocker: sim-held, art, claimed by (pool-next-blocker-labels | unknown | fresh worktree (24 min old), slug not on main: work in flight |
| ad4c42e122ce3b881 | 1 | Sindarosa squarer silhouette: tail 135%, neck 112%, frame 280 (hero-silhouette-proportions | superseded | Sindarosa rebake and spec on main (same blob) |
| ad5cc08a4be022a42 | 1 | Write gate:fast result to .scratch/gate-result.json (gate-fast-result-file) | unknown | fresh worktree (40 min old), slug not on main: work in flight |
| ad732eb3ecaba0c23 | 7 | Re-apply ui screen helper splits (merge-ui-screen-splits) | superseded | long-ui13/15/17 split merged on main; settings split via settings-sections.ts |
| ad8c0d389aa0ca9e9 | 1 | Fix two repo-test reds: idea status folder, known-red idea path | superseded | idea already moved/closed in ideas/done on main |
| add55669975389103 | 1 | Close 4 shipped brainstorm ideas, fix ring-plates status (ideas-close-merged-1130c) | unknown | fresh worktree (17 min old), slug not on main: work in flight |
| aed04585c33ab7d88 | 1 | Split long functions in defence-view.ts (split-defence-view) | superseded | split landed on main via another branch (idea in done) |
| aef4dd67998d2fce0 | 1 | Split tag-view mountTagView into small helpers, move flash drawing to tag-flash.ts (split- | superseded | split landed on main via another branch (idea in done) |
| af1799fcf4a855a72 | 2 | idle auras: earth distinct from fire, dark dust pall halo and ochre seam (IA9) | superseded | slug on main (2 commits), branch idle 11855 min |
| af2a012cbe7a740d9 | 1 | Log slow merge:queue checks and show merge lock holder (merge-queue-log-slow-gates) | superseded | slug on main (2 commits), branch idle 2145 min |
| af350c9b73827594f | 1 | worktree:prune skips recently active worktrees (--min-age, default 30 min) and counts them | superseded | worktree-prune --min-age on main |
| af6da07c12e94ebaa | 1 | Chat dock: wrap head controls, visible muted border (chat-screenshot-verify) | superseded | patch-equivalent on main (git cherry all -) |
| af73c15db899c62cd | 1 | Findings: hard-corner-release scoping; melee-wall-hold-drawn-overlap shipped (ideas-scout) | superseded | slug on main (2 commits), branch idle 2172 min |
| afe0758f784246c1f | 1 | Route gate:commit through cpu-slot so parallel builders cap at TTE_CPU_SLOTS (gate-fast-bu | superseded | patch-equivalent on main (git cherry all -) |
| affb6d8db1944352e | 1 | Ease walk phase to stride boundary on stop (smoother-fighter-movement) | superseded | slug on main (5 commits), branch idle 760 min |
| balance-echo-pax | 1 | Re-measure echo/pax 2v2 (balance-2v2-echo-pax-r37): outliers gone, close idea | superseded | idea already moved/closed in ideas/done on main |
| disk-tier | 1 | Disk guard: per-tier timing log and early stop once above the floor (disk-guard-tick-tier- | superseded | slug on main (2 commits), branch idle 1283 min |
