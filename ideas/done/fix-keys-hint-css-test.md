---
status: done
sim: no
size: S
added: 2026-12-08
---
# fix-keys-hint-css-test

The PC gate went red because tests/repo/versus-keys-hint-min-text-css.test.ts matched the literal `p.id = 'arcadeKeysHint'`, but arcade-keys-hint.ts now uses ARCADE_KEYS_HINT_ID (c4cf07538). The regex accepts both forms.
