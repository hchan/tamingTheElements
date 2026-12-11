---
status: done
priority: low
added: 2026-12-08
---

# Nightly clean route vs "new reds" message

The 2026-12-08 collect log said "nothing to collect (pass)" and then "no fresh target: tonight's full run at d5c4fba had new reds ...".

## Finding

- The two statements do not conflict in logic; the message was wrong. "nothing to collect (pass)" is the precheck/collect step seeing a usable pass status. The run at d5c4fba was GREEN (state pass, 386/386, no reds; nightly-stages: collect ok, verdict green in nightly-push-status.json).
- The clean route was NOT taken. `statusUsable(st, now, notBefore)` is false because the full run finished at 07:28Z, before this job started at 09:00Z (notBefore = job start), so `pushRoute` returned 'second-chance'. The "nightly clean push" log heading is just `describePush`, printed by `pushLastGreen` too.
- `secondChancePick` skips tonight's own sha (`lastCleanRun(lines, tonightSha)`), picked the older green 396f450, found it already in origin/main (staleBehind), and the stale branch hard-coded "had new reds" regardless of tonight's verdict.
- Fix (message only): the stale wording now follows `nightVerdict(tonight)`: "had new reds" only for new-red; for green/known-red it says the run had no new reds but finished before this job started. Test: tests/repo/nightly-push-stale-green-wording.test.ts (fails without the change).
- Open question, not changed: a green run that finished before the job start is refused by design (freshness guard); whether a green full run from the same night (06:00 start) should count as usable is a policy call. Edited nightly-push.ts (where the message lives), not nightly-fix.ts.
