---
status: done
priority: low
added: 2026-12-13
---

# move-probe ignores its arguments

tools/sim/move-probe.ts ran the full probe for any argument, including `--bogus-zz`. It now has a pure
`parseProbeArgs` helper: unknown arguments print a usage line on stderr and exit 2; `--help` prints usage
on stdout and exits 0. Test: tests/repo/move-probe-args.test.ts. `untested-move-probe` covered only
`probeRace`, not argument handling, so it was not folded in.
