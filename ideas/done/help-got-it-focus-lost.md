---
status: done
added: 2026-12-13
priority: medium
---

# Help "Got it" drops focus to body

The keys-moved note "Got it" button removed itself while focused, so focus fell to <body>. Fixed: focus moves to #helpLessonsHeading (tabindex -1, preventScroll) before the note is removed. Test in src/ui/screens/help-keys-moved.dom.test.ts.
