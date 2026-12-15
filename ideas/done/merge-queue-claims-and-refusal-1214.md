---
status: done
added: 2026-12-14
priority: low
---

# Merge-queue claim release, refusal reason, scout test path (from builder-process-gaps-1212 items 4-6)

- Release a merged branch's pool claims when its merge-queue row lands with rc=0, and find why `isMerged` missed `signature-slot3-morblass`; test that fails without it (tools/ci/merge-queue*, pool-check*).
- Print the refusal reason in the `mq: <branch> rc=19` result line (the reason is only in the runner log body today).
- `scout:check` flags a `test:` path no vitest project includes (only `src/**` and `tests/{repo,lint,sim}/**` run); scout prompts say tools are tested from tests/repo importing ../../tools/....

## Progress 2026-12-14

- Done (mq-claims-refusal): runner releases the branch's and the subject wp-id's claims on rc=0; the `mq: <branch> rc=N` line carries ` why: <reason>` (tests/repo/mq-runner-claims-refusal.test.ts).
- Done earlier: scout:check flags an unrunnable test path (tools/ci/scout-brief-check.ts, RUNS_TESTS_RE).
- Done: `isMerged` (`mergedOnMain`, tools/ci/pool-check.ts) missed `signature-slot3-morblass` because it matches only a `Merge ...` subject ending in `(slug)`. That slug was an umbrella WP: its commits (scope, cue recipe, pickCues hook) are non-merge, and the work reached main under other Merge subjects (`signature-trap-cues`, `morblass-rime-urchin-painter`, `signature-slot3-morblass-golive-1212`). No Merge subject with the exact slug ever existed, so the miss is correct behaviour and a history quirk, not a bug; counting non-merge commits would falsely release live multi-step claims. Pinned by a regression test in tests/repo/pool-claim-release-on-merge.test.ts. Claims for such slugs are released by the mq-runner rc=0 path or by hand.
