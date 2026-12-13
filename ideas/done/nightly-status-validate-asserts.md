---
status: done
added: 2026-12-13
priority: low
---

# nightly-status tests: validateStatus asserts prove more than "not rejected"

Two specs asserted `expect(validateStatus(...)).toBeDefined()`, which passes even if validateStatus drops fields. They now use a round-trip
`toEqual` of the input status. Proved by temporarily making validateStatus drop `playwrightMs` and `reason`: both specs went red; reverted.
