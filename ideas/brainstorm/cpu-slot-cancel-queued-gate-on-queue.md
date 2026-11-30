---
status: idea
added: 2026-11-30
sim: no
size: S
priority: low
---

# cpu-slot drops a queued gate once its branch is merged or queued

Problem: queued gate runs keep waiting for a slot after their branch merged or entered the merge queue.
Change: cpu-slot checks the branch against main and queue.md while waiting and exits without running.
Files: tools/ci/cpu-slot.*, its test.
Detail (2026-11-30): `mq-add` should tell that builder's waiting gate to cancel at once; today it waits about 11 min and then exits 76.
