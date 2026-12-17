---
status: in-progress
added: 2026-12-17
priority: medium
sim: no
---
# builder brief template runs the repo guard tests that gates catch late

Goal: the standard builder brief (and `pool:launch` brief text) tells builders to run `vitest run --root . tests/repo` for the files they touch, at least `no-host-literals`, `repo-map` and `no-team-block-alias`, and never to write an email address (for example a commit trailer string) into a `tools/` source file. Why: on 2026-12-17 the mq-rc9 builder put a trailer email into tools/ci/mq-auto-merge-main.ts; its PC gate burned 880 s to fail `no-host-literals`, found only by running tests/repo by hand. Test: a tests/repo case asserting the brief template text names those guard tests. Files: tools/ci/pool-launch.ts brief text (or the template file it reads), its test.
