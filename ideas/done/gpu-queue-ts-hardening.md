---
status: done
added: 2026-12-13
priority: low
---

# gpu-queue TS hardening

`gpu:remove` treated any unreadable reference file as empty (now only ENOENT does; other errors exit 78). `gpu:*` verbs rejected nothing extra
(now extra positionals and flags a verb ignores are a usage error, exit 2, before any PC call). `parseReply` turned a malformed reply line into
a usage-coded SyntaxError (now a CtlError with the unreachable code 94). Tests: tests/repo/gpu-queue-ts-hardening.test.ts.
