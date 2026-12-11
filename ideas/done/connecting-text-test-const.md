status: done
sim: no
size: S
added: 2026-12-08

# connecting-text-test-const

Two dom tests hard-code the 'Connecting...' literal: online-lobby-view.dom.test.ts (:39) and online-quick-words.dom.test.ts (:57). Replace both with the exported `CONNECTING_TEXT` from online-quick-model so a wording change is made in one place. Test-only; in the words test only that line and the import change.
