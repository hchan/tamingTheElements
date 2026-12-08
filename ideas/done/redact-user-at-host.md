---
status: done
size: S
added: 2026-11-30
---
# Redact masks user@host, not only IPs

tools/ci/red-notices.ts redact masks IP addresses but leaves the user part of ssh://user@host, so a user name can reach coord:show, brief and idea output (project rule: no host, IP, user or key in repo or output). Extend redact (or reuse an existing shared redactor under tools/ci) to cover user@host and ssh:// forms. Files: tools/ci/red-notices.ts, tests/repo/red-notices.test.ts. Acceptance: a notice containing ssh://me@10.0.0.5/x yields neither me nor the address in list, brief and idea output.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: coordinator follow-up filing 2026-11-30.
