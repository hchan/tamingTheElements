---
status: done
added: 2026-12-13
priority: medium
---
# Reject unknown flags in touched-specs, nightly-diagnose and nightly-install

Each CLI now exits 2 with a usage line on an unknown flag or stray argument; real flags (`--mark`, `--json`, `--budget`, `--max-tests`, `--base`, `--check`, `--dry-run`, `--uninstall`, `--with-flake`, `--with-metrics`) keep working. The three entries are removed from tests/repo/fixtures/argv-unknown-flag.json.
