---
status: brainstorm
added: 2026-11-29
---

# mq-add derives the merge subject from the branch's last commit

sim: no | size: small | blocked-by: none

~/claudetmp/mq-add.sh needs a hand-written subject each time. Move it into tools/ci/ and default the subject to 'Merge <last commit subject>' from the branch tip when none is given. Test with a temp repo.
