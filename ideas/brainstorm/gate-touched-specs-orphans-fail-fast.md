---
status: idea
added: 2026-11-29
sim: no | size: small | blocked-by: none
---

# gate:fast: fail fast, naming the orphan specs

`tests/repo/touched-specs.test.ts` "has few orphans" hit 6 > 5 on main and silently failed the 23:00 precheck, with no hint which specs were the orphans.

Add a fail-fast step to `gate:fast` (see `tools/ci/gate-fast.ts`) that prints the orphan spec names and the limit before the test runs, so the cause is one line instead of a hunt. Acceptance: a test that fails without the message; the message lists each orphan path.
