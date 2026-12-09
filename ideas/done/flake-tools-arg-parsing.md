---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Flake tools: strict argument parsing

e2e-flake.ts took the next token as the `--summary-json` file even when it was another flag; flake-hunt.ts silently ignored unknown
arguments (`--budget 30`, `--repeat=3`) and ran with defaults, spending PC time. Both get an exported `parseArgs` that throws.
