---
status: done
priority: low
added: 2026-12-08
---

# Tab from a focused non-stop inside the root jumps to the first stop

`src/ui/tab-wrap.ts` treats a focused element inside the root that is not a tab stop (a heading with tabindex=-1, as Help's "Jump to" chips focus) like lost focus, so Tab wraps to the first stop instead of moving on. Only wrap when focus is a stop or the BODY; otherwise leave Tab to the browser.
