---
status: done
added: 2026-12-13
priority: medium
---

# argv-reject-p0-evidence-shadow

e2e-p0.ts, evidence-shadow-report.ts and evidence-shadow-scan.ts now exit 2 on unknown flags and stray arguments.
The two evidence-shadow CLIs keep their optional positional paths (`pathArgsOrExit` in evidence-shadow-report.ts);
e2e-p0 accepts exactly `--dry-run`. The three entries are removed from tests/repo/fixtures/argv-unknown-flag.json.
