---
status: idea
added: 2026-11-29
size: S
sim: no
---
# Nightly push: push the last tested-green commit when the newest run is red only in unrelated specs

Split from nightly-push-blocked-unrecorded-reds. On 2026-11-28 a RED full e2e (15 reds, all green again by day on 2026-11-29, so likely load-related or since fixed) blocked the push and origin/main did not move from 2026-11-26. Consider letting the push job push the newest commit that was green in a previous run when the newest run is red only in specs untouched by the diff since that commit. Needs a design for what "unrelated" means (changed files vs spec imports) and a test in tools/ci.
