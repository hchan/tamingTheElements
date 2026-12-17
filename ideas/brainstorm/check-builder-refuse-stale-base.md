---
status: idea
added: 2026-12-17
priority: medium
---
# check:builder refuses a stale base

Goal: before the 10-minute PC gate, check:builder exits with a one-line message when the branch is behind main (git rev-list --count HEAD..main > 0) and says run git merge main. Why: two builders' gates went red on dev-url-switches-doc only because their base lacked a docs fix. Test: tests/repo case with a stub behind-count. Files: tools/ci/check-builder*.ts.
