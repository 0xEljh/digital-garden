# Publish an explanation to the Learning log

Install the dependencies with `bun install --frozen-lockfile`. Run these
commands from the repository root, or use the absolute path to the script.
The script resolves input and output paths from your working directory.

```sh
bun scripts/garden-cat.ts --figures
bun scripts/garden-cat.ts examples/learning/aliasing.md --dry-run
bun scripts/garden-cat.ts examples/learning/aliasing.md --preview ./wheel.html
```

Open the printed file URL. Reduce the sample rate to seven. The same dot
appears in every frame. The preview needs no server and writes a new file.
Choose a fresh filename for a second preview.

## Publish an interactive HTML article

Use HTML when the explanation has its own design or interactive figures.
Copy [coin-flips.html](coin-flips.html), or add a `<title>` and three tags
to the `<head>` of an existing page:

```html
<meta name="garden-slug" content="coin-flips">
<meta name="garden-date" content="2026-03-17">
<meta name="garden-topic" content="Probability">
```

The log serves the article as written, with its own styles and scripts.
It adds one line above it: a link back to the log, the topic and the date.
Start the file with `<!doctype html>` and include a `<body>` tag. Embed local
images, styles, fonts and data. `garden-cat` names any `src`, `href` or `poster`
that points to a local file. It does not check paths inside scripts or CSS.
Keep the file within 4 MiB. Check the `--preview` at phone width.

Scripts run on the site's own origin, so publish only HTML you trust.

### Use the site's theme

Add one more tag if the article doesn't need a look of its own:

```html
<meta name="garden-theme" content="site">
```

The log then supplies the site's colors, fonts, headings, links and code, and
follows the theme the reader chose. Any rule you write overrides it. You still lay out
the page and style its controls. `garden-cat --help` lists the variables to
use. The theme is added by `--preview` and `--publish`, so the source file
looks plain on its own.

## Write a Markdown manuscript

Use Markdown when a built-in figure covers the idea. The log supplies the design.
Copy [aliasing.md](aliasing.md) and change its slug, topic and date.
Use up to 80 lowercase letters and digits with single hyphens between words
for the slug. Quote numeric slugs and labels in YAML. Write a plain `#` title,
at least one paragraph and one to sixteen `garden` blocks. Paste a block from
`--figures` where you want the reader to try it.

Use `##` and `###` headings, emphasis, inline code, lists, quotes and absolute
HTTPS links. Put literal markup or braces in inline code. Use flat YAML
without aliases or tags. Keep the file within 64 KiB of UTF-8 and each line
and YAML mapping within 4,096 characters. Use `-` instead of a filename for stdin.

## Publish or correct a page

Only `--publish` contacts a host. It publishes to `https://0xeljh.com`
through the `garden-learning` SSH alias. Use it when the author asks for
publication. Use `--preview` for private review. If you installed
`garden-cat`, you can use it in place of `bun scripts/garden-cat.ts`.

```sh
bun scripts/garden-cat.ts answer.md --publish --json
bun scripts/garden-cat.ts revised.md --publish --replace "$current_revision" --json
```

Save the returned `revision` alongside the manuscript. Success requires that
the detail page and its index link both show that revision. An identical retry
returns `unchanged`. If the connection drops, resend the same request.
If verification fails after a commit, check both pages before editing.
If you get `conflict`, read the current entry and reconcile changes before
passing its revision to `--replace`. Every failure exits nonzero.

See [the host instructions](../../scripts/learning-host.md) to set up a destination.
