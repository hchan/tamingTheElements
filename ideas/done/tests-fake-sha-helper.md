# tests-fake-sha-helper

status: done
sim: no
size: S

Add tests/repo/helpers/fake-sha.ts (`fakeSha(ch)` = ch.repeat(40)) and replace the local `const SHA = 'x'.repeat(40);` definitions in tests/repo with it.
