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

## Write the manuscript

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

Only `--publish` contacts a host. Use it when the author asks for publication.
For staging, configure the SSH alias `garden-learning-staging` and set
`GARDEN_STAGING_ORIGIN` to the loopback address of your staging web server
or operator tunnel, for example `http://127.0.0.1:3115`.

```sh
bun scripts/garden-cat.ts answer.md --publish --target staging --json
```

For public publication, configure the separate `garden-learning` SSH alias.
The public command verifies the page at `https://0xeljh.com`.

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
