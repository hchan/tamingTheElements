---
status: done
added: 2026-12-02
sim: no
size: S
---
# min-text-shots: main-menu and Online cases pass without the CSS fix

## Problem
In `tests/e2e/min-text-shots.spec.ts`, case a (main menu at 1280x720) passed with main's `03-main-menu.css` restored: at that size 0.72em already computes above 14px, so the 14px floor is not exercised there. The chat case (d) does fail without its fix (badge 12px). The chat note line also never fills (the second emote is not refused as too fast), so only its font size is checked, not a visible note.

## Proposed fix
Run case a (and b) at a size where the em-based value falls below 14px (a small base font, or a short viewport), and trigger a real note (for example an over-length draft or a rapid-send refusal) so the note fit check runs.

## Test
Case a fails with main's `03-main-menu.css`; case d asserts a non-empty note.
