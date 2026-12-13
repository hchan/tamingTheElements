---
title: trapstats and report check their file arguments
status: done
added: 2026-12-13
priority: medium
---

trapstats.mts now checks the output path before the long run (missing or flag-like: exit 2 with usage);
report.mjs exits 2 with usage when the input file is missing or unreadable.
Test: tests/repo/trap-ablation-args.test.ts.
