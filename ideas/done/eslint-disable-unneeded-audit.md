---
status: done
added: 2026-12-15
priority: low
---

# Drop unneeded eslint-disable in main.dom.test

The `{} as Record<string, unknown>` in the `vi.hoisted` mock needed a disable of no-unnecessary-type-assertion. Typing a `const flags: Record<string, unknown> = {}` inside the hoisted callback removes the assertion and the disable. eslint, typecheck and the dom test pass.
