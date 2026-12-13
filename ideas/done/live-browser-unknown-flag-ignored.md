---
status: done
added: 2026-12-13
priority: low
size: S
---

# live-browser parseArgs silently ignored unknown options

`parseArgs` in tools/live-browser-match-lib.ts skipped every argument except `--runs`, so `online:live-browser --bogus` or a stray positional passed. Siblings online:measure and relay:conformance exit 2.

Done: anything other than `--runs N`, `--runs=N` or `--help` returns `unknown option <arg>`; `main` already exits 2 on a string before any env or build step. Tested in tests/repo/live-browser-match.test.ts.
