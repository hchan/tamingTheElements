---
status: done
added: 2026-11-28
---

# Result screen: arena canvas sits under the Play again/Back controls

## Goal
Fix the result-screen layout so the arena canvas no longer sits under the Play again and Back controls. The controls must be fully visible and clickable and must not cover the final frame.

## Why
The overlap hides the end-of-match arena and can intercept clicks.

## Size
Small (CSS and layout of the result view, one screenshot check, one e2e assertion on bounding boxes).

## Sim-blocked
no

## Shared files
Result-screen CSS only. Check with real-game screenshots.

## Shipped
2026-11-28: Online result with the finished arena now shows one compact controls row (status, Play again, Back) above the arena, which keeps the rest of the viewport (src/ui/styles/online-ended.css, `onlineEnded` class in online-quick-view.ts). e2e box assertion added to tests/e2e/online-result.spec.ts (chat test, long gate). Screenshot: .scratch/result-layout/after-result.png. Versus (arcadeResults) result was checked and had no overlap.
