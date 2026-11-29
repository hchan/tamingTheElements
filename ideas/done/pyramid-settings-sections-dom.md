---
status: done
added: 2026-11-29
---

# Settings section checks move to a dom test

sim: no | size: small

Move the section checks from tests/e2e/settings-sections.spec.ts into a new src/ui/screens/settings-sections.dom.test.ts; the e2e keeps only page height and the sticky Save/Back. Fails without it: make Advanced open by default and the dom test goes red. Files: those two. Acceptance: gate:fast plus one e2e run of the spec.
