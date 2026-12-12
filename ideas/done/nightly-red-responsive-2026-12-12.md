---
status: done
added: 2026-12-12
priority: high
sim: no
---

# Nightly red: responsive spec at 1366x768

Nightly full e2e at 078f5c6 failed `tests/e2e/responsive.spec.ts:111`, title "viewport 1366x768 > menu, help, garrison and battle fit the viewport" (`expect(received).toEqual(expected)`, deep equality; not known-red).
Rerun: `pnpm e2e -- tests/e2e/responsive.spec.ts --repeat-each 3`.

Root cause: the Settings/Credits splash heading (.heading is width:100%) gained 14px side padding without box-sizing: border-box, so once the splash art loaded the page overflowed by 20 px at 800 and 1024 wide (cold first run per worker; passes on retry). Fix in src/ui/styles/screen-backdrop.css. PC repeat-each 3: 51 passed, 0 flaky.
