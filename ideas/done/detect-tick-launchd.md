---
status: done
added: 2026-12-01
sim: no
size: S
---

# Schedule detect:tick with a launchd job

Finding (scout, 2026-12-01): `detect:tick` (package.json script; tools/ci/detect-tick.ts) has never run. Nothing schedules it, `.git/tte-gate/detect-runs.json` does not exist, and no launchd job uses `tools/ci/launchd/tte-run.sh`. The red detector being silent is itself a red.

Goal: a template `tools/ci/launchd/dev.tte.detect-tick.plist.tmpl` that runs `detect:tick` on an interval through `tte-run.sh` (so it writes beats), registered in the job list of `tools/ci/nightly-install.ts` so `nightly:install` installs it and `--check` checks it. Tests: template renders, job listed, `--check` flags it when not loaded.
