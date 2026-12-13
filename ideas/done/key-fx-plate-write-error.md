---
status: done
added: 2026-12-13
priority: low
---

# key-fx-plate: clean error when the destination cannot be written

`tools/assets/key-fx-plate.ts` main() caught parse and key errors but not `writeFileSync(args.dst, png)`, so a bad destination such as
`/nonexistent/dir/x.png` printed a raw ENOENT stack. The write is now wrapped: it prints one line `error: cannot write <dst>: <message>` and
exits 2 (the same code the file already uses for its other errors). Test: `tests/repo/key-fx-plate-args.test.ts` spawns the tool with a missing
destination directory under `.scratch/` and expects one stderr line, a non-zero exit and no stack.
