---
date: 2026-12-29
report: "Key Bindings showed no gamepad section, with no words, when its code file did not load (for example in a tab left open over a new release)"
cause: "The failed load was swallowed; the section's place now says it could not load, with Reload page (idea [slow-or-failed-loading-1229](../../ideas/done/slow-or-failed-loading-1229.md))"
test: "`src/ui/screens/key-bindings-pad-lost.dom.test.ts`"
screenshot: "`.scratch/shots/after/pad-section-missing.png` in the fix worktree"
---

Found by reading the loading path (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
