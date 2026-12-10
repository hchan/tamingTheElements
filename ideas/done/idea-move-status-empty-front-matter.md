---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---
# idea-move withStatus with empty front matter

`withStatus` uses `text.replace(body, ...)`; an empty front matter body inserts the status before the opening `---`. Replace by index, default `today` to the local date, add `priority: low` when no front matter.
