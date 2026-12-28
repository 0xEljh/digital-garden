# Serve the Learning log

Install a pinned copy of the repository outside the site's deployment checkout.
Run `bun install --frozen-lockfile` with development dependencies enabled.
The writer needs the Markdown parser, HTML verifier, and fonts at runtime.
Use Bun and Linux `flock` from util-linux. Run the writer as a dedicated
account. Keep the installation read-only for that account.

## Initialize a destination

Give staging and public separate accounts, keys and state directories.
For a local rehearsal, run:

```sh
export GARDEN_LEARNING_TARGET=staging
export GARDEN_LEARNING_ROOT="$(mktemp -d)"
bun scripts/garden-publish.ts init
```

For a server, use an empty, persistent directory on a local filesystem.
Give the writer ownership and the web server's read-only group traversal
permission. Set the group on the root and use the writer's primary group
for new files. The writer creates private `state.json` files and group-readable
HTML. Set `GARDEN_LEARNING_TARGET=public` only on the public writer.

If the first `init` fails, inspect the state directory. If `current` exists,
check the index before retrying. If `current` is missing and the directory
contains only files from that first attempt, retry in a fresh empty directory.
Never initialize over an existing log.

Configure the publishing key with `restrict` and a forced command. The launcher
must set the two variables above, use a fixed `PATH` and run
`bun /absolute/path/to/scripts/garden-publish.ts` **without arguments**.
Disable forwarding, terminal access and other shell access for this key.
Keep host keys and SSH aliases in the client's SSH configuration.

## Route the pages

Point the Learning log locations at `$GARDEN_LEARNING_ROOT/current/public`.
Serve `index.html` at `/learning` and `entry/<slug>.html` at
`/learning/<slug>` for slugs matching `[a-z0-9]+(?:-[a-z0-9]+)*`.
Return 404 for missing or invalid entries and 503 for a missing index.
Keep other requests under `/learning/` out of Next.js.

Send `Cache-Control: private, no-store`. Disable file lookup caching,
ETags and timestamp-based 304 responses for these routes. Verify a
[staging publication](../examples/learning/README.md) before building
the site with `NEXT_PUBLIC_LEARNING_LOG=1`. This enables the navbar link,
search destination and `/learning` command. Individual explanations stay
out of the posts feed and the build-time search index.

## Maintain the log

Back up `current/state.json` and `withdrawn.json` independently of the
generation directories. Only an operator can withdraw a page:

```sh
bun scripts/garden-publish.ts withdraw aliasing
```

This removes the page from the new generation and reserves its slug.
Retry an interrupted withdrawal to finish the removal record. The previous
generation may still contain the manuscript.

To pause writes, create `$GARDEN_LEARNING_ROOT/paused` under an exclusive
`flock` on the root directory. Keep writes paused during a renderer upgrade.
Run `bun scripts/garden-publish.ts rebuild` with the new installation.
Check the live revisions and switch the launcher to that installation before
removing `paused`. On failure, use a compatible installation to rebuild the
latest manifest. Switching to an older snapshot can undo edits or withdrawals.

For disaster recovery, keep the log offline until you can reconcile all
withdrawals and issue fresh revisions for restored pages. The writer does
not automate backup restoration.
