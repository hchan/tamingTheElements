---
status: done
added: 2026-12-01
source: scout c4 refill7b
sim: no
size: S
---

# gate-pc: say why the PC log tail is missing

`tools/ci/gate-pc.ts` `noteInfra` swallowed a failed fetch or a missing output.log, so a red PC gate printed no tail and no cause. Print one line naming the reason and keep the verdict. Only gate-pc.ts plus a hermetic test (injected fetch).
