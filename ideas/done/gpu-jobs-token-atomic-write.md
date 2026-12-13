---
status: done
added: 2026-12-13
priority: low
---

# gpu:setup writes the client token atomically

`gpu:setup` wrote `<config dir>/token` with a plain `writeFileSync`, so a crash or full disk could leave a truncated token. It now goes through
`saveToken` (tools/gpu-queue/jobs.ts), which uses `writeAtomic` (new optional `{mode}`, default behaviour unchanged): a 0600 temp file in the same
directory, renamed onto `token`; the temp is removed when the rename fails. Test: tests/repo/gpu-jobs-token-atomic.test.ts (fake fs only).
