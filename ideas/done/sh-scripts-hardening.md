---
status: done
added: 2026-12-13
priority: medium
---

# Shell script hardening

Three confirmed bugs, fixed with `tests/repo/sh-scripts-hardening.test.ts`:

- `tools/sim/low-races/mat.sh`: unchecked `out=$1` let the loop start hundreds of runs after `: > ""` failed, and failed runs were ignored. Now `${1:?usage}` and the loop stops on the first failed run.
- `tools/dev/remote-run.sh`: `-c`, `-o`, `-e`, `-w` as the last argument looped forever (failed `shift 2`, no `set -e`) instead of exit 2; `mktemp` fell back to `/tmp`. Now exit 2 with a message, and the job file lives in the outdir.
- `tools/sim/ai-measure.sh`: unquoted `$O` broke on spaces, and `classic done $?` hid an s2 failure. Now quoted, and the line reports the first non-zero of s2 and s6 plus both statuses.
