---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The first page says why the game does not start instead of staying on Loading

## Goal

Before the game's script has run, no failure to download or run it may leave "Loading..." with no explanation.

## Files

- `index.html`
- `src/game/boot/entry-failure.dom.test.ts`
- `docs/QA-REGRESSIONS.md`
- `docs/qa-regressions/2026-12-29-first-load-loading-forever.md`
- `ideas/done/first-load-failure-1229.md`

## Outcome

Test: `src/game/boot/entry-failure.dom.test.ts` (the four new cases failed before the change).

- JavaScript off: the page now says that the game needs it, in place of "Loading...".
- A browser without module scripts: says that it is too old.
- A browser that reads module scripts but has no `replaceChildren`: the error handler threw and "Loading..." stayed. It now shows the message and Reload page.
- A file the browser cannot read (SyntaxError): adds "If that does not help, update your browser".
- Already covered: a script that does not download or throws, offline wording, a stylesheet that fails, a new deploy that removed old files (same message with Reload page), extension errors.
- Not covered: a download that hangs without failing stays on "Loading...".
- Unproven: no real browser run, no old browser, no run with JavaScript off.
