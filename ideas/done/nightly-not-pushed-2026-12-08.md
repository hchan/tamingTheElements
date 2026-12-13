---
status: done
added: 2026-12-08
sim: no
size: S
priority: medium
---

# Night of 2026-12-08 NOT PUSHED

Cause: the 02:00 push job's precheck genuinely failed claude-check (azureADTokenProvider / CredentialUnavailableError, a transient auth env failure) and tonight's full run at d5c4fba had new reds with no fresh green target; `nightly:diagnose` reads those status files correctly. The blocker is a true record of the 02:00 run, not a stale-file defect (see ideas/brainstorm/nightly-diagnose-precheck-blocker-age-hint.md).

Result of the builder: no code defect found, no code change. Left in-progress: closes when a fresh green full run of main is pushed.

Progress 2026-12-13: closed. origin/main is at 078f5c676 (2026-12-11), and the filing merge bf7014601 is an ancestor of it, so a fresh run of main was pushed.
