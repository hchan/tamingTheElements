---
status: done
added: 2026-12-13
priority: low
---

# fun-gates --team-sizes empty values

not a defect: `""`, `1,,2`, `1,`, `,1` and a missing value already exit 2 with a usage line (regex check per element; node parseArgs rejects the missing value); `1,1` only repeats a run, harmless.
