---
status: idea
priority: medium
added: 2026-12-14
sim: no
size: S
---

# daily-result-row

Goal: Add `dailyResultRow(line: string, copy: (text: string) => Promise<void>): HTMLElement`, a row with id `dailyResultRow`. It shows the share line, a "Copy result" button, and a polite live status that reads "Copied" or "Copy failed". It takes strings only, because ui may not import `src/game/app` (depcruise `ui-layering`). It uses the existing `el` helper from `../dom`.

Files: src/ui/screens/daily-result-row.ts (new), src/ui/screens/daily-result-row.dom.test.ts (new)

Test: The row renders the line; clicking the button calls `copy` with the line and shows "Copied"; a rejected `copy` shows "Copy failed"; the button has `type="button"`.

Acceptance: dom project green; no banned words; not wired yet.
