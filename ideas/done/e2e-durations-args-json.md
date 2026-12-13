---
status: done
added: 2026-12-13
priority: low
---

# e2e:durations argument and JSON checks

`tools/ci/e2e-durations.ts` ignored unknown flags, let `--sha --write` take `--write` as the sha, and threw a stack trace on corrupt JSON
(`--sync-src`, `--from`). Now an unknown flag or a flag without a value prints usage and exits 2; corrupt JSON prints
`e2e:durations: cannot parse <path>` and exits 1 with nothing written. Test: `tests/repo/e2e-durations-args.test.ts`.
