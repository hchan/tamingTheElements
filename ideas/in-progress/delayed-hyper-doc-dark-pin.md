---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# delayed-hyper doc dark pin

`docs/design/delayed-hyper.md` cited `version.ts:499` (the code is at line 500). Line number dropped; a `version.ts:NNN` citation is now banned. Test `tests/repo/delayed-hyper-doc.test.ts` pins the "dark" claims by reading sources as text: enable flag false, window 50, `super.ts` does not import delayed-hyper.
