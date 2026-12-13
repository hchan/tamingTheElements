---
status: done
added: 2026-12-13
priority: medium
---

# Six e2e specs check page errors

a11y-focus, settings-sections, key-bindings-top, tour-card-portraits, cinematic-keys and hero-details-shot now call `collectErrors(page)` and end with
`expect(errors).toEqual([])`. The six entries are removed from `tests/repo/fixtures/e2e-page-errors.json` (the ratchet list only shrinks).
