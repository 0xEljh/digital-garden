# Serve the Learning log

Use one restricted SSH publisher on `sleeper-service`. nginx serves static
pages at `https://0xeljh.com/learning`. Publishing does not rebuild Next.js.
For ordinary edits, follow the [author instructions](../examples/learning/README.md).

The log lives on the host's local disk. A disk failure can erase entries
and the record of withdrawn addresses. Keep any source file
you want to reuse. No staging host, tunnel, or backup destination is required.

## Install the renderer

The dotfiles module `nixos-config/hosts/sleeper-service/services/garden-learning.nix`
pins the renderer and the publisher's public key. For an existing release,
use the directory named by `releaseName` and verify its `outputHash`.
To package a new release, run this in the garden checkout on Linux with
the host's Bun version and a populated dependency cache:

```bash
set -euo pipefail
rev=$(git rev-parse HEAD)
scratch=$(mktemp -d)
dir=$scratch/garden-learning-$rev
mkdir "$scratch/src"
git archive "$rev" package.json bun.lock tsconfig.json lib/learning \
	lib/display-theme.ts public/fonts examples/learning 'scripts/garden-*.ts' \
	| tar -x -C "$scratch/src"
(
	cd "$scratch/src"
	bun install --frozen-lockfile --ignore-scripts --backend=copyfile \
		--offline --no-progress
	bun --no-install test lib/learning
	python3 "$OLDPWD/scripts/package-learning.py" "$dir"
)
basename "$dir"
nix hash path "$dir"
```

Update both pin values for a new renderer. Transfer the directory to the
system builder. Check its name and hash again. Run
`nix-store --add-fixed --recursive sha256 "$dir"` before building NixOS.
Review the system changes and switch. The switch installs the candidate.
It does not select the active writer or initialize state.

## Activate an empty log once

Start a root Bash session on the host. Reuse these definitions for
maintenance:

```bash
set -euo pipefail
name=garden-learning
root=/var/lib/$name
control=$root-control
active=/nix/var/nix/gcroots/$name
candidate=$(readlink -e "/etc/garden-learning/$name-candidate")
as_writer() {
	setpriv --reuid="$name" --regid="$name" --clear-groups --no-new-privs "$@"
}
```

Check that the account uses the forced publisher command and nginx belongs
to the writer group. The empty state directory must belong to the writer
and the control directory to root. Valid routes return 503 while offline.
Only run this block for a new log:

```bash
test ! -e "$control/online"
test ! -L "$active"
test ! -e "$active"
as_writer "$candidate" init
ln -sT "$candidate" "$active"
sync -f /nix/var/nix/gcroots
as_writer test -x "$active"
sudo -u nginx test -r "$root/current/public/index.html"
if sudo -u nginx test -r "$root/current/state.json"; then exit 1; fi
touch "$control/online"
sync -f "$control"
```

Check that `/learning` returns 200 HTML with `Cache-Control: private, no-store`.
An unknown slug must return 404. Verify the empty index without publishing
a sample. If initialization stops midway, inspect `current` before continuing.

## Connect the author

Use a dedicated key. Put only its public half in `key` in the host module.
Configure this alias on the client with the verified OpenSSH endpoint:

```sshconfig
Host garden-learning
	HostName writer.example.org
	User garden-learning
	IdentityFile ~/.ssh/garden-learning
	IdentitiesOnly yes
	ControlPath none
	StrictHostKeyChecking yes
```

Run `ssh -T garden-learning </dev/null`. Expect an `invalid` receipt and a
nonzero exit. This checks the connection without sending a manuscript.
Use `garden-cat` or `bun --no-install scripts/garden-cat.ts` from the checkout.
`--publish` targets the public log. If the reply is lost, repeat the same
request. If verification fails, inspect both URLs before changing anything.

Keep discovery off for an empty log. After the first approved entry, check
the revision on its page and index link. To enable discovery, build the site
with `NEXT_PUBLIC_LEARNING_LOG=1 bun run build` and deploy that build.
Verify the navbar, search, and `/learning` command. Omit the flag and rebuild
to hide discovery. A service restart alone cannot change it.

## Withdraw an entry

Set `slug` to the address to remove. In the host session, run:

```bash
(
	flock -x -w 120 9
	as_writer "$active" withdraw "$slug"
) 9<"$control"
```

Check for 404, absence from the index, and the slug in the manifest's
`reserved` list. Repeat an interrupted withdrawal to finish the local
removal record. The previous generation can still contain the body.

## Change or roll back the renderer

Use the host session above. Keep the control lock through verification.
Pause writes before rebuilding so a failed release stays paused.

```bash
exec 9<"$control"
flock -x -w 120 9
as_writer flock -x -w 60 "$root" sh -ec \
	'touch "$1/paused"; sync -f "$1"' sh "$root"
old=$(readlink -e "$active")
ln -sT "$old" "$active.previous.$(date -u +%s%N)"
as_writer "$candidate" rebuild
ln -sT "$candidate" "$active.next"
mv -Tf "$active.next" "$active"
sync -f /nix/var/nix/gcroots
```

Check the active link, index, current revisions, and withdrawn addresses.
On failure, leave writes paused. Inspect any unfinished `.next` link.
To roll back, repeat with the previous compatible script as `candidate`.
Always rebuild the latest manifest. An old generation can undo corrections
or restore withdrawn entries. After verification, resume writes:

```bash
as_writer flock -x -w 60 "$root" sh -ec \
	'rm "$1/paused"; sync -f "$1"' sh "$root"
exec 9<&-
```

## Take the log offline

If you lose the manifest or cannot establish which entries were withdrawn,
remove the online marker:

```bash
rm -f "$control/online"
sync -f "$control"
```

Check that valid Learning routes return 503 and new publications fail.
The rest of the site can keep serving. Without trustworthy state, leave
the log offline. Do not run `init` as a repair.
