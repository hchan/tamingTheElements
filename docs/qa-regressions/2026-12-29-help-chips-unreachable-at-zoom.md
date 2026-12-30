---
date: 2026-12-29
report: "At 150% or 200% browser zoom, Help's last Jump to chips were off the right edge and a mouse wheel could not reach them"
cause: "The short-window rule made the chips one sideways row with a hidden scrollbar; written for phones, it also matched a zoomed desktop (idea [help-chips-unreachable-at-zoom-1229](../../ideas/done/help-chips-unreachable-at-zoom-1229.md))"
test: "`tests/repo/help-jump-chips-css.test.ts`"
screenshot: "docs/qa/help-chips-wrap-1229.png"
---

Found by a browser layout probe (not owner-reported).
