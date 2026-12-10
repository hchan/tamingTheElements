---
status: done
added: 2026-12-10
priority: medium
---
# Online guest side: cleanse and low-health feeds

Two hardcoded side-0 checks broke the online guest (side 1): `feedCleanse` cleared the swap-refused notice only on a team-0 tag-in, and `pollLowHealth` watched team 0's active hero, so the guest heard the host's low-health warning.

Done: both take `side: 0 | 1 = 0`; `TickPipelineHost.side?` feeds `feedCleanse`; Arena wires `localSide()`. Tests in `arena-feeds.test.ts` and `arena-tick-pipeline.test.ts`. Parent: [online-p2-live-verify](../brainstorm/online-p2-live-verify.md).
