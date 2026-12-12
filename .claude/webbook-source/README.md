# Webbook source

This folder builds `docs/webbook/jonokotha-webbook.html` (the bilingual list of every Jonokotha function, with Built / Partial / Planned chips). It is kept here, outside `docs/`, so `npm run lint` does not read it (`.claude/**` is ignored).

- `data/a.mjs` … `g.mjs`: the catalogue, one file per group (A report, B track, C participation, D MP office, E trust and responsible AI, F language and access, G judges and partners). `data/h.mjs` defines the entry shape. Each entry has one status (`built`, `partial`, `planned`), English and Bangla text, an evidence line (project files) or a work package number, and the website address.
- `chapters.mjs`: the fixed chapters (cover and honesty note, how to read, what Jonokotha is, who uses it, journeys, deferred list, open facts, glossary).
- `build.mjs`: assembles the page. Counts, the judging-part table and the journey chips are computed from the entries, never typed. `style.css` and `app.js` are inlined into the output.
- `verify.mjs`: checks that every evidence path exists, the colour contrast pairs, and that the page has no external references or emoji. `routes.mjs`: checks that every listed address has a page.

- `data/tests-*.mjs`: one test guide per entry, keyed by entry id (`tests-h.mjs` defines the shape): who signs in, the address, numbered steps and the expected result in very simple English and Bangla, plus why it cannot be tested by hand or what is known to be missing. The build stops if an entry has no guide, if a guide has no entry, or if a Partial entry has no "not a bug" text. When a function changes, change its guide in the same edit.
- `testing.mjs` builds the Testing section (how-to-test intro and one card per function); `tests.js` is the tracker that runs in the page (results in localStorage, export and import as JSON or CSV). Never write a password or key in a guide.

From the project root:

```
node .claude/webbook-source/build.mjs
node .claude/webbook-source/verify.mjs
node .claude/webbook-source/routes.mjs
```

`data/update-2026-12-13.mjs` (the user-fixes changes of 13 December) is applied after the two below.

`data/update-2026-12-12.mjs` (the 16 features merged on 12 December) is applied after `data/update-2026-12-11.mjs`, which holds the corrections and new entries of 11 December and is applied on top of the group files; fold it into them when convenient.

Rules kept in the data: a Built entry needs an evidence line; a Partial entry needs evidence and a "what is missing" text; a Planned entry needs a work package and no evidence. The build stops if one is broken. Never name another product or team. Re-check Built entries against the code before the final submission, because the code moves.
