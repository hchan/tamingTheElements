---
status: done
priority: low
added: 2026-12-08
---

# About heading shows as an empty dark bar

Verdict: real bug, fixed (not screenshot timing).

Cause: the gold-leaf heading rule in src/ui/styles/main/02-menu-controls.css clips a gradient to the glyphs (`background-clip: text`) and sets a transparent text fill. The backdrop rule in src/ui/styles/screen-backdrop.css uses the `background:` shorthand with a higher-specificity selector, which resets the clip to border-box. The fill stayed transparent, so the text vanished over the dark scrim. Settings uses the same rule, so it had the same bug.

Fix: the backdrop rule now sets `-webkit-text-fill-color` and `color` to `--color-heading`, `filter: none` and a small text shadow.

Proof (headless Playwright, 1280x720, taken after `__TTE__.settled()`, throwaway spec deleted):
- Before (sha 4c2312f, unfixed css): the heading bar is empty, no text visible.
- After: "About" is visible as gold lettering on the dark scrim bar.

Tests: tests/repo/screen-backdrop-heading-fill.test.ts pins the solid fill (jsdom/happy-dom ignores css, so the colour check lives in a node test); the About dom test asserts the h1 is present with text "About".

e2e ran on: PC (queue job raw-20261210-143952-short-ed88e9, short lane, sha ea2b5dd, 2026-12-10T06:40-08:00); baseline run PC job raw-20261210-144027-short-513b0d. Both were uncommitted-tree runs: the router warned the tested sha differs from HEAD, so these are screenshots only, not gate proof.

Label: the throwaway spec was not kept (no gate label needed).
