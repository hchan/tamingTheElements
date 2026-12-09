---
status: done
added: 2026-12-02
---

# Repo test flags macOS-only shell in scripts the PC runs

## Problem

tte-run.sh passed on the Mac and hung on the Linux PC gate, freezing main. The Mac-only construct was found only on the PC.

## Proposed fix

tests/repo/shell-portability.test.ts scans tracked scripts in tools/ci, tools/gpu-queue, tools/dev and .claude/hooks for `stat -f`, `sed -i ''`, `date -j/-v`, `gtimeout`, `pbcopy`, `osascript`, `launchctl`, `md5 `, `xargs -J`, BSD-only `ps -o` fields, `pmset`, `sw_vers`, `diskutil`. Per-line `# portable-ok: <reason>` or the ALLOW map (path to reason) silences a hit.

Hits found on main: only `.claude/hooks/stop-agent-pool.sh` (pmset, guarded by `command -v`), marked portable-ok. tools/ci/launchd/ is out of scope (nested dir, Mac-only). tools/ci/tte-run.sh is another builder's.

## Test

The scanner is unit-tested on strings (stat -f, sed -i '', date -v, gtimeout, md5 fail; portable forms, comments and portable-ok lines pass).
