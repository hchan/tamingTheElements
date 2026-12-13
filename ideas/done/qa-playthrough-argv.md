---
status: done
added: 2026-12-13
priority: low
---

# qa playthrough validates argv

`tools/qa/playthrough.ts` had no argv handling: `--help` or `--foo` started a server and launched Chromium. Now `-h`/`--help` prints usage
(exit 0) and any unknown flag or stray positional exits 2, all before anything starts. `main(argv, deps)` takes an injected launcher; tests in
`tests/repo/qa-playthrough-argv.test.ts` never launch a browser. The entry point only runs when the file is the script, so importing it is safe.
