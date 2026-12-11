# The area widget

A small box a news site or community page can show: how many public reports its area has had in the last 90 days, how many are waiting, in progress or resolved, and the four latest. It is free.

Paste this where the box should appear, changing `YOUR-SITE` to Jonokotha's address and `bd-017` to the area's key (`GET /api/v1/constituencies/search?q=...` finds it):

```html
<iframe src="https://YOUR-SITE/embed/bd-017?lang=bn" title="জনকথা: এলাকার সমস্যা"
        style="width:100%;max-width:420px;height:520px;border:0" loading="lazy"></iframe>
```

`lang=en` gives English.

## What it shows and what it cannot do

- Only what any visitor to Jonokotha can already read: public reports, never who reported them.
- Sample areas say that the data is a sample.
- It sets no cookie and runs no script. It cannot read anything from the page around it.
- It may be up to 15 minutes old.
- Every link opens Jonokotha in a new tab.
