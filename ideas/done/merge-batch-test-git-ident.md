---
status: done
added: 2026-12-01
sim: no
size: S
---

# merge-batch test needs a repo-local git identity

PC gate run 20261202-043324-unit-2e2be6 had 2 reds in tests/repo/merge-batch.test.ts: the PC has no global git identity, so the
rebase run by tools/ci/merge-batch.ts in the fixture repo failed (`empty ident name`). Fix: the fixture writes a local
`user.name`/`user.email`, and the file runs with HOME empty, no global/system config and `user.useConfigOnly=true`, which reproduces the PC on the Mac.

Other tests/repo files that mention commit/rebase/merge without any identity setting (candidates to audit; all were green on the PC run, so likely mocks):
base-check, ci-pure-helpers9, cpu-slot, gate-continue-after-failure, gate-locks, gate-stamp-enoent, ledger-stamps-os-offset, nightly-e2e-ledger,
nightly-fix-gate-reds-source, nightly-fix-land, nightly-push-dry-sources, nightly-push-pc-source, nightly-push-source, pc-run-ledger-dual-write,
redmain-fix, redmain-state, run-ledger-verify, slo-logic.
