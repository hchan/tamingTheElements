---
status: done
added: 2026-12-13
priority: medium
---

# frame-trace-reject-args

tools/gen/gen-frame-trace.ts ignored argv, so a typo like `--chek` silently regenerated the trace. It now calls `rejectArgs` (as gen-luts and gen-design-tables do): extra args exit 2 with usage, `--help` exits 0, no-arg output unchanged. Test: tests/repo/gen-frame-trace-args.test.ts.
