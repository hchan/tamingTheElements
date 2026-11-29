---
status: done
added: 2026-11-27
---

# Merge: nightly, gate and gpu tool test branches

Five finished test-only branches covering tools/ci and gpu-queue pure helpers.

All branches are 1 commit ahead of main, test-only, none touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md).

| Branch | Sha | Queued | What | Duplicate |
|---|---|---|---|---|
| wt-gap-tools8 | afe80049 | yes | browser-slot owner, gate verdictLine/formatGates tests | no |
| wt-gap-tools13 | e4d7a37b | yes | nightly-fix-state pure helpers | no |
| wt-gap-tools17 | 0aa6606c | yes | nightly-fix path helpers | no |
| wt-gap-tools18 | 0888feed | yes | gpu-queue client parseReply and userToken | no |
| wt-gap-tools19 | 2e842688 | yes | nightly-precheck pure helpers | no |

Next step: merge via merge:queue (all queued, each adds only new test files).

Shipped: all five branches merged (ahead=0 on 2026-11-28).
