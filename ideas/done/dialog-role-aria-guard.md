---
status: done
added: 2026-12-12
priority: low
---

# Repo guard: role=dialog needs aria-modal and a label

Two sites today, both correct: `src/game/a11y/pause-dialog.ts:95` and `src/ui/tester/panel.ts:190`. Nothing stops a third modal shipping without them.

- **Test** (`tests/repo/dialog-role-aria.test.ts`, new, same structure as [waapi-reduce-motion-guard](../brainstorm/waapi-reduce-motion-guard.md)): every non-test `src/**/*.ts` that sets role `'dialog'` also has `aria-modal` and `aria-labelledby` or `aria-label`; at least 2 dialog files are found.
- **Acceptance:** passes; removing `aria-modal` from `src/ui/tester/panel.ts` in a scratch edit fails it. Size S, no sim.
