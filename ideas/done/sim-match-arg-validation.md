---
status: done
added: 2026-12-13
priority: medium
---

# sim:match argument validation

`--difficulty` now parses as a positive plain decimal (0, empty, negative, hex and exponent exit 2; presets such as 0.85 work; default 1 unchanged).
Mode-only flags are no longer silently dropped: `--style` needs `--tournament`, `--a/--b` cannot be used with `--tournament`, `--cc` needs
`--ruleset arcade`. Tests in `tests/repo/sim-match-args.test.ts`.
