---
status: done
added: 2026-12-13
priority: low
---
# sh-assets-scripts-argv

tools/assets/hero-sd/smoke.sh now uses `set -eu`, handles `-h`/`--help` (usage, exit 0) and rejects other args (exit 2)
before resolving ROOT or removing anything. tools/assets/setup-venvs.sh validates all args first (help exit 0, unknown
name or option exit 2, `--dry-run` kept) before creating any venv. Test: tests/repo/sh-assets-scripts-argv.test.ts.
