---
status: done
added: 2026-12-13
priority: low
---

# pc-setup.sh ignores its arguments

`tools/dev/pc-setup.sh` never read `$1`, so `--help` or a stray flag ran the real setup (dirs, clones, fetches, installs). Now `-h|--help` prints
usage and exits 0, any other argument prints usage to stderr and exits 2, both before any side effect. No arguments behaves as before (it is
run via `ssh ... bash -s < pc-setup.sh`). Test: `tests/repo/pc-setup.test.ts`.
