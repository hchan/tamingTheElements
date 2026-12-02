---
status: done
added: 2026-12-01
---

# pc-remote upload time bound

A hung upload held the PC gate tick lock for hours. `tools/gpu-queue/client.ts` bounds its tar upload, but the upload path in `tools/ci/pc-remote.ts` (`submit` and the ctl.sh upload) had no bound. Done: `run` takes an optional `timeoutMs` (SIGKILL, result EXIT.ssh with `timedOut`); both uploads use `UPLOAD_TIMEOUT_MS` (5 min, env `TTE_PC_UPLOAD_TIMEOUT_MS`) and throw `PcError(..., EXIT.upload)` "upload timed out". Local constant because client.ts imports pc-remote (importing back would be circular). Test: `tests/repo/pc-remote-upload-timeout.test.ts`.
