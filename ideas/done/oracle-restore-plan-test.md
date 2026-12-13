---
status: done
added: 2026-12-12
priority: medium
---

# Test the oracle restore credentials guard

`tools/oracle/restore.ts` must never extract `war/WEB-INF/user.properties`, and nothing tests that. Extract a pure `restorePlan(env, root)` into `tools/oracle/restore-plan.ts` returning tag, out dir (`TTE_ORACLE_DIR` or `<root>/.oracle`), archive args and tar args with `--exclude war/WEB-INF/user.properties`; the script uses it. Unit test `tests/repo/oracle-restore-plan.test.ts` (the repo project; vitest does not include tools/): exclude flag present, archive args `archive --format=tar legacy-crafty-1.0 war`, out dir env override and default. No git or tar calls in the test. Never read or print the credentials file.
