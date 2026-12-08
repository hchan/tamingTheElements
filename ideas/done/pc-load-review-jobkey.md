---
status: done
added: 2026-12-01
sim: no
size: S
---

# PC load review: jobKey findings (pc-job.ts, e2e-route-remote.ts)

Reviewer Majors, fixed here (ctl.py and client.ts are other builders' slices):

3. `jobKey` hashes the tree, but `report` compared the requested commit sha with the sha the reused job ran, so a valid dedupe on the same
   tree under another snapshot sha ended as exit 99 RUN_SHA_MISMATCH. A reused job on the same tree is no longer a mismatch.
4. `jobKey` sorted every token after `--`, so `--grep a --project b` and `--grep b --project a` collided. Only spec-file positionals are
   sorted now; `--opt value` pairs keep their order.
