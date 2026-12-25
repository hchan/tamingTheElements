---
status: done
added: 2026-12-24
priority: medium
sim: no
---

# A changed main.css partial runs the tests that read main.css

`tests/repo/touch-css.test.ts` put main red on 2026-12-24 after a change to `src/ui/styles/main/10-help-first-run.css`. It reads
the stylesheet through `readMainCss()` and names no partial, so neither `check:pc` nor `mq-add` picked it.

Outcome: `mainCssGuards` in `tools/ci/guards-for-files.ts` adds every repo test that reads the bundle when `main.css` or a
partial changes, for both checks. Test: `tests/repo/guards-for-files-main-css.test.ts`.
