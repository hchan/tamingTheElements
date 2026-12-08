---
status: done
added: 2026-11-29
---

# online-result chat spec: "arena ends inside the viewport" still red on main

Owner rule: fix means verified on main. After the pickAndReady fix (online-result-pickandready-red) merged, the PC short-lane rerun of
`tests/e2e/online-result.spec.ts` (job 20261130-010455-short-cad61f) passed 7 of 8 and failed
`:308 chat: lines both ways, unread badge, rate note, counts-only events, and chat on the result screen` with
`arena ends inside the viewport` (again button at y about 32, width about 192).

- Read the failure in `.scratch/remote-e2e/20261130-010455-short-cad61f/` (output.log) or rerun with the router.
- Decide whether the layout or the assertion is wrong; fix with a test that fails without the change.
- Verify on merged main: rerun the same spec (3 repeats) through the e2e router; copy the `e2e ran on:` line.
- Files: tests/e2e/online-result.spec.ts, src/ui/styles/main/22-online-live.css. No sim files.
