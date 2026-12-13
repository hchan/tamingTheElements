---
status: done
added: 2026-12-13
priority: medium
---

# nightly:install --check ignores the PATH value

`pnpm nightly:install --check` reported all 14 jobs stale because the rendered template embeds the invoking shell's PATH while installed
plists carry the install-time PATH. `checkLoaded` now compares plists with the `<string>` after `<key>PATH</key>` normalised
(`normalisePlistPath` in tools/ci/nightly-install.ts), so only real differences (command, schedule, working dir, other env) are stale.
`nightly:install` still writes the full PATH; dry-run output is unchanged. Test: tests/repo/nightly-install-check.test.ts.
