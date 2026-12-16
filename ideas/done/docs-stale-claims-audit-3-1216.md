---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Stale claims audit pass 3: TESTING, OPTIMISTIC-CI, BRANCHING, .claude/rules

Checked about 40 numeric, flag, path and command claims against `tools/ci/*.ts`, `tools/gpu-queue/ctl.py`, `package.json` and `tools/ci/slo.json`.

| # | Claim | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | OPTIMISTIC-CI: "today's code still ages a red 90 minutes or 3 failing files before it freezes" | STALE, fixed | `freezeFor` in pc-gate-logic.ts: any red freezes at once |
| 2 | gpu-pc.md: "Mac fallback for short runs only" | STALE, fixed | offload-routes.json e2e:short is `pc`; TESTING.md PC only since 2026-12-01 |
| 3 | TESTING.md gate:push "PC first, Mac fallback only for short runs" | STALE, fixed | same; the router is PC only |
| 4 | pc-gate SUPERSEDE 30 min, RUNNING_CANCEL 45 min, STALE_PENDING 60 min | ok | pc-gate-logic.ts |
| 5 | HEARTBEAT 4 h | ok | `HEARTBEAT_MIN = 4*60` |
| 6 | MQ_RECENT_MERGES default 10, 60 s cap | ok | merge-queue-recent.ts |
| 7 | pool target slots + 5, max 20; disk floor 20 GB; battery 20 %; pacing 5 min / 2 per 10 min, relaxed 30 s / 5 under load 20 | ok | pool-queue-depth.ts, pool-disk.ts, pool-battery.ts, pool-pacing.ts |
| 8 | nightly:diagnose exits 20/21/22; coord:tick STARVED exit 23 at 2 or fewer | ok | nightly-diagnose.ts, coord-tick.ts |
| 9 | SLO table (1/2/3 missed, params, restWaitH 6) | ok | slo.json |
| 10 | Push deadline 20 h, tick every 20 min; reverify at most 20 specs; stale green 6 h (nightly), 48 h (push) | ok | push-deadline-logic.ts, red-reverify.ts MAX_SPECS, nightly-target.ts, nightly-push-history |
| 11 | Nightly important budget 4800 s | ok | e2e-nightly-set.json |
| 12 | GPU server: 10 GB disk floor, 14 d retention, RAM floor 4096, reserve 300 s, reuse 12 h, stale queued 3 h, follower idle 15 min | ok | ctl.py |
| 13 | Probe backoff 0/3/8 s, down TTL and flag TTL 15 s, short hold load 25 / 600 s, Mac load 14, retry-89 300 s / 3 attempts / 120 s | ok | pc-probe.ts, pc-flag.ts, pc-decide.ts, e2e-route.ts, e2e-retry.ts |
| 14 | Nightly fix: precheck and full run 90 min, run cap 6 h, 22:00 daytime stop, round budget 5 USD, min round 20 min | ok | nightly-fix-logic-schedule.ts |
| 15 | Script names (gate:fast, check:pc, check:builder, reverify:reds, detect:tick, push:main, gpu:ram-summary, gpu:remove, gpu:admin, scout:check, pool:launch, coord:tick, slo:check, redmain:fix, nightly:install) | ok | package.json |
| 16 | BRANCHING.md, other rules files | no wrong claim found beyond pass 2 |  |

Not fixed (out of scope, files not on the WP list): `tools/ci/offload-routes.json` pc-gate note says "about every 30 min" while the docs and code are hourly (a tools/ci file, a risk row). Not verified: measured figures and historical dates.
