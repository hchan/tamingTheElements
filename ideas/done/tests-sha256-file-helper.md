# tests-sha256-file-helper

status: done
added: 2026-12-08
sim: no
size: S

Twelve tests/repo files define the same local `sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')`.
Add `tests/repo/helpers/sha256-file.ts` (`sha256File`) and import it as `sha` in each. Variants (resolve(ROOT, p), string input, indented in-block copies) are left alone.
