---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Settings load keeps the focused heading

`mount` adds the h1 and the router focuses it; renderForm and the load-error path then replaced it with a new h1, so focus fell to body. Create the heading once in mount and re-add the same node (as objectives.ts does).
