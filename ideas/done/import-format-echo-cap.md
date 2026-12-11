---
status: done
priority: low
added: 2026-12-08
---

# Cap the format value echoed by parseImport

parseImport echoes the file's own `format` value in its error without limit. Show only strings, cut to about 40 characters, generic message otherwise.
