# The library

Sequences that come with Genomology but are not inside the app: each is a file here, fetched
only when it is chosen in ☰ More › Sequence. So the app stays small however many there are, and
however large they are. (PhiX174, the one shown when the page opens, is inside the app:
`content/sequences/phix-illumina.json`.)

To add one:

1. Put its file here, in the form of `content/sequences/*.json` (`schema`, `name`, `title`,
   `description`, `source`, `circular`, `genes`, `bases`; see `src/core/sequence.ts`,
   `parseSequence`). `scripts/build_lambda.py` makes one from a GenBank record.
2. Add a line for it to `index.json`: `id`, `file`, `name`, `title`, and its numbers of `bases`
   and `genes` (the list in the app is written from these, before the file is fetched).
3. Say where it came from in `CREDITS.md`.
4. `npm test` checks that every file in `index.json` is there, reads, and has the numbers given.

These files are served as they are (`/library/…`), not built into the script, so CI's limit on
the script's size does not count them.
