---
status: done
added: 2026-11-30
---

# nightly:diagnose leftover minors

Review minors of tools/ci/nightly-diagnose.ts not covered by tests yet:

- DST: the 02:00 slot uses local `setHours`; add a test across a DST change (spring-forward night) that `slotOf` and `statusNight` still key the same night.
- The CLI `main()` has no test (git failures, marker write, stdout text); only the pure core and `exitFor` are tested.
- The missed-push check (no status tonight) depends on the reflog of `refs/remotes/origin/main`, which is empty in a fresh clone; the CLI then skips the check with a stderr note. Decide whether that should alert instead.
- The 05:00 launchd slot: see nightly-diagnose-0500-launchd-slot.md.
