---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# parseBase and auto-queue-chain --out reject flag tokens as values

`parseBase` (tools/ci/changed-files.ts) used the next token unchecked, so `--base --json` gave a git option; use `flagValue`, which also accepts `--base=abc`. `parseArgs` (tools/ci/auto-queue-chain.ts) took `--skip` as the `--out` file name; a value starting with `--` is now a usage error.
