---
status: done
added: 2026-12-01
source: gate-red-streak-no-fix slice B
---

# nightly:install --check must be loud about unloaded or stale jobs

Detection gap: the launchd job `dev.tte.redmain-fix-tick` merged at 17:56 but its plist was not loaded until 20:57, and nobody noticed. `nightly:install --check` (tools/ci/nightly-install.ts) must fail loudly.

Behaviour: for every planned job, print one `RED nightly-install: <label> not loaded` or `RED nightly-install: <label> stale` line (stale = the installed plist in ~/Library/LaunchAgents differs from the rendered template, or is missing). Exit 3 when any RED line was printed (2 stays "corepack not found"), else 0. The launchctl list and plist reads are injected so tests never touch real launchd.

Test: tests/repo/nightly-install-check.test.ts fails on main (no RED lines, exit 2).
