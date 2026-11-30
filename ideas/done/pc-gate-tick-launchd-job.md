---
status: done
added: 2026-11-30
---

# pc:gate tick as its own launchd interval job (results never wait for a coordinator tick)

On 2026-11-30 job cce9be failed on the PC but stayed "pending" for about an hour, because `pc:gate tick` only runs when the coordinator tick calls it. Goal: an interval LaunchAgent (every 5 min, `dev.tte.pc-gate-tick`) that runs `pnpm pc:gate tick`, so a finished job is collected and the next sha submitted without a session. Add it to `tools/ci/nightly-install.ts` as an interval job like `WATCH_JOB` (installed by `pnpm nightly:install`, removed by `--uninstall`, nothing machine-specific committed), with a test like the watch-job one.
The tick already skips inside the nightly window and when the sha is unchanged. Sim: no. Installing on the owner's laptop is a separate step the owner runs.

Done: `PC_GATE_JOB` (dev.tte.pc-gate-tick, 300 s) in tools/ci/nightly-install.ts, installed by default via the shared tools/ci/launchd/dev.tte.pc-gate.plist.tmpl; test in tests/repo/nightly-install.test.ts.
