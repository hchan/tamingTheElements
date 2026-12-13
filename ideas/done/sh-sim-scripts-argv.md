---
status: done
added: 2026-12-13
priority: low
---

# sim shell scripts validate argv

`tools/sim/low-races/mat.sh` and `tools/sim/ai-measure.sh` treated `--help` as an output path, truncated or created it and started tournaments.
Both now print usage for `-h`/`--help` (exit 0), exit 2 on flags or bad counts before any file, directory or tournament, and `ai-measure.sh`
exits 1 when `mkdir -p` fails. `mat.sh` writes to a temp name and moves it into place at the end. Test: `tests/repo/sh-sim-scripts-argv.test.ts`.
