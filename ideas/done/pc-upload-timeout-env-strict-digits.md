---
status: done
priority: low
added: 2026-12-08
---

# pc-remote upload timeout env: strict digits

`uploadTimeoutMs` in `tools/ci/pc-remote.ts` parsed TTE_PC_UPLOAD_TIMEOUT_MS with `Number(...)`, accepting '1e9' and '0x10'. Accept only `/^\d+$/` and > 0, else `UPLOAD_TIMEOUT_MS`. Tests in `tests/repo/pc-remote-upload-timeout.test.ts`.

Done: strict `/^\d+$/` parse, `uploadTimeoutMs` exported, cases added to the upload-timeout test.
