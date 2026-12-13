---
status: done
added: 2026-12-13
priority: medium
---

# argv unknown-flag: e2e-port and gate-fast-entry

`tools/ci/gate-fast-entry.ts` now rejects any flag outside `--base <ref>`, `--force`, `--pc`, `--mac` (what gate-fast.ts and gate-pc.ts read) with exit 2 and a usage line, before the skip check or any cpu-slot wait. No caller passes another flag (pc-job passes `--base`). Entry removed from `tests/repo/fixtures/argv-unknown-flag.json`.

`tools/ci/e2e-port.ts` is a false positive and its baseline entry stays: it is a library, not a CLI. Its only `process.argv` read is the default argument of `assertBrowserSlot`, which looks for Playwright's `--list` among arbitrary Playwright arguments; rejecting unknown flags there would break every `playwright test` flag.
