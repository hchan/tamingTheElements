---
status: done
priority: low
added: 2026-12-10
---

# Help line length fix (Changing sky, Super)

MENU-D in help.dom.test.ts needs every Help line at most 100 chars. Shortened the Changing sky line (was 125) and the Super line (was 128, also over) in
src/ui/screens/help-guide.ts, keeping their meaning.
