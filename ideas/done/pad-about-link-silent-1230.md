---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# A on the project link on About says why no tab opened

## Problem

A browser opens a new tab only for a key, click or touch. A gamepad's A on the About page's project link was blocked and
the page said nothing.

## Files

- `src/ui/screens/about.ts`, `src/ui/file-choice.ts`, `src/ui/file-choice.dom.test.ts`

## Outcome

The page now says "Opening a new tab needs a keyboard or mouse." under the link. Test: `src/ui/file-choice.dom.test.ts`
(failed on the old code; user activation is stubbed in happy-dom). No browser or real pad was tried.
