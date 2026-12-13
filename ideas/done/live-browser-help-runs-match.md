---
status: done
added: 2026-12-13
priority: medium
---

# live-browser-match: --help ran a real match

`parseArgs` skipped `--help` and `main` had no help path, so `pnpm online:live-browser --help` with the relay env set built and played a real match.
Fixed: `--help`/`-h` prints usage and exits 0 before any build, env read or connection; an unknown flag prints the error plus usage and exits 2.
`main` takes an injectable match runner so tests never touch a relay.
