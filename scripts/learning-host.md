# Serve and recover the Learning log

Start with **staging** on `sleeper-service`. Keep `publicKeys` empty and
site discovery off until staging passes recovery. A NixOS switch installs
the candidate and reserves the routes. It does **not** initialize the log,
select the writer, or open access. Valid routes return 503 while offline.
The writer regenerates only the log, outside the Next.js checkout.

## Freeze the renderer

Use Linux, Git, Python 3, Bun, util-linux, and Nix. The host module is
`nixos-config/hosts/sleeper-service/services/garden-learning.nix` in
dotfiles. At `bf883b0` it expects Bun 1.3.13 and this fixed-output input:

```text
releaseName = "garden-learning-1d83cb79144ad3f699d659e8e7d77b8009953e0e";
outputHash = "sha256-2t1bJqvKetqW5wV9zp/0Lij9cNwVoK25bpxUJCXhhUc=";
```

From the garden repository, export the final committed revision to a fresh
directory. Use the same Bun version as the candidate and a populated cache.
Include development dependencies. The helper copies the writer, reader,
fonts, and runtime packages. Review its package list if imports change.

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
(
	cd "$dir"
	mkdir "$scratch/state"
	GARDEN_LEARNING_ROOT="$scratch/state" GARDEN_LEARNING_TARGET=staging \
		bun --no-install scripts/garden-publish.ts init
)
basename "$dir"
nix hash path "$dir"
```

Require `initialized` from the isolated writer. A package count alone
cannot tell you whether the renderer can read every font and license.
To reproduce the original pin, use its full revision for `rev` instead of
`HEAD`. For an update, record **both** the new basename and recursive hash
in the host module. Rehearse that exact directory before activation.
Preserve a copy for recovery. On the system builder, verify the transferred
directory's name and hash, then import it before building:

```bash
nix-store --add-fixed --recursive sha256 "$dir"
```

Keep the import until the system build roots it. The derivation cannot
download a missing renderer. Review the NixOS build and switch separately.
For a format change, check compatibility with existing manifests, the
backup reader, and the nginx slug rules before switching.

## Provision staging

1. Use the host module imported by `web-apps.nix`. Supply a dedicated
   staging key in `stagingKeys` as `"algorithm base64"` without a comment.
   The two lists default to empty and must never share a key. Use ordinary
   OpenSSH, with host fingerprints verified separately. Keep writer accounts
   out of alternative SSH access policies. Keep private keys on the client.
2. Provide persistent local state with `flock`, atomic rename, directory
   `fsync`, and room for several complete generations. Mount independent,
   encrypted storage at `/mnt/garden-learning-backup` with root-only access.
   Check its **identity** with `findmnt --mountpoint` before each recovery
   or activation. The unit checks only that the path is a mount point.
   Set retention and stale-backup alerts. The timer runs hourly with up
   to five minutes of jitter and never prunes. Keep removal records for
   the lifetime of the log.
3. After the system switch, use a fresh root Bash session for one target.
   Repeat this setup for each maintenance session:

```bash
set -euo pipefail
name=garden-learning-staging
target=staging
root=/var/lib/$name
control=$root-control
active=/nix/var/nix/gcroots/$name
candidate=$(readlink -e "/etc/garden-learning/$name-candidate")
backups=/mnt/garden-learning-backup/$name
as_writer() {
	setpriv --reuid="$name" --regid="$name" --clear-groups --no-new-privs "$@"
}
getent passwd "$name"
sshd -T -C "user=$name,host=localhost,addr=127.0.0.1,lport=22"
nix-store -q --references "$candidate"
```

Check that the shell and forced command both end in `/bin/$name-publish`.
Require public-key authentication from `/etc/ssh/authorized_keys.d/%u`,
no forwarding, no TTY, and no user startup file. Confirm the candidate
references the intended renderer, Bun, and util-linux. Test the active
nginx configuration and confirm its workers have the writer group.
Restart workers in a maintenance window if their groups are stale.
Only loopback `127.0.0.1:3115` should serve `learning.localhost`.

## Initialize and activate an empty log

Check that `$root` is empty, mode 0750, owned by `$name:$name`.
`$control` must be root-owned, mode 0755, with neither marker present.
Check that `$active` is absent. Never run `init` over existing state.

```bash
as_writer "$candidate" init
as_writer readlink "$root/current"
as_writer stat -c '%a %n' "$root/current/state.json" \
	"$root/current/public/index.html"
ln -sT "$candidate" "$active"
sync -f /nix/var/nix/gcroots
as_writer test -x "$active"
```

Expect `initialized`, `generations/<UUID>`, manifest mode 0600, and HTML
mode 0640. On failure inspect `current` before retrying. Quarantine a
partial first attempt. The active GC root must point directly at the
resolved store script, never the mutable `/etc` link. Check nginx can
read HTML but cannot read the manifest or write the log.

Enable backups and take the first snapshot:

```bash
findmnt --mountpoint /mnt/garden-learning-backup
touch "$control/backup-enabled"
systemctl start "$name-backup.service"
systemctl list-timers "$name-backup.timer"
ls -lt "$backups"
```

Check for a **new** root-only file. A skipped unit can exit successfully.
Set `snapshot` to its absolute path and check it with:

```bash
jq -e --arg t "$target" '.state.target == $t and .state.format == 1
	and .state.reserved == .withdrawn' "$snapshot"
```

Rebuild a private scratch copy as described under recovery. Only then
run `touch "$control/online"` and `sync -f "$control"`. This enables both
HTTP and the SSH launcher. A missing `online` disables both.

## Verify the staging client

Install the `garden-cat` wrapper from the shared dotfiles packages on the
author's machine. It runs `bun --no-install` against the checkout at
`$GARDEN_DIR` or `$HOME/digital-garden`. Install its frozen dependencies
first. Check `command -v garden-cat` and `garden-cat --figures` in a fresh
shell. The direct equivalent is `bun --no-install scripts/garden-cat.ts`.

Configure this client alias before wildcard defaults. Replace the hostname
and identity with the verified OpenSSH endpoint and staging identity.

```sshconfig
Host garden-learning-staging
	HostName writer.example.org
	User garden-learning-staging
	IdentityFile ~/.ssh/garden-learning-staging
	IdentitiesOnly yes
	ControlPath none
```

Use a **separate operator connection** for the tunnel. Leave this running
in its own terminal while testing. The publishing key cannot forward ports.

```bash
ssh -N -o ExitOnForwardFailure=yes \
	-L 127.0.0.1:39540:127.0.0.1:3115 OPERATOR_ALIAS
```

In another terminal, set `GARDEN_DIR` to the prepared checkout. Always
specify `--target staging`: **omitting it publishes to public**.

```bash
export GARDEN_STAGING_ORIGIN=http://127.0.0.1:39540
curl -sS -D - -o /dev/null "$GARDEN_STAGING_ORIGIN/learning"
garden-cat "$GARDEN_DIR/examples/learning/aliasing.md" \
	--publish --target staging --json
```

Expect HTML, `Cache-Control: private, no-store`, and `verified: true`.
Compare `data-slug` and `data-revision` on the detail `article` and the
matching index link with the receipt. Unknown or malformed slugs must
return 404. A missing index must return 503. No Learning route should
fall through to Next.js.

Repeat from another directory. Expect `unchanged` with the same revision.
Edit a copy and add `--replace REVISION` to the staging command. Check the
new figure and revision. A different edit against the old revision must
conflict. On uncertain delivery, inspect both pages and retry the **same**
request. Never automatically replace against a newer revision.
See the [author examples](../examples/learning/README.md).

## Release or roll back a renderer

Rehearse with a private copy of the latest manifest first. In the host
session acquire the control lock **before** the state lock. The launcher
holds a shared control lock even while waiting for input. Keep descriptor
9 open through verification. Release the state lock after persisting the
pause because the writer acquires that lock itself.

```bash
exec 9<"$control"
flock -x -w 120 9
as_writer flock -x -w 60 "$root" sh -ec \
	'touch "$1/paused"; sync -f "$1"' sh "$root"
```

Check the latest backup and manifest. Resolve any interrupted operator
work before proceeding. Keep the previous script rooted for rollback.

```bash
old=$(readlink -e "$active")
ln -sT "$old" "$active.previous.$(date -u +%s%N)"
as_writer "$candidate" rebuild
ln -sT "$candidate" "$active.next"
mv -Tf "$active.next" "$active"
sync -f /nix/var/nix/gcroots
```

Expect `rebuilt`. Check the active link, every live article and index
revision against the latest manifest, and 404 for each reserved slug.
Only after the checks pass, resume writes:

```bash
as_writer flock -x -w 60 "$root" sh -ec \
	'rm "$1/paused"; sync -f "$1"' sh "$root"
exec 9<&-
```

On failure leave `paused` in place. Reacquire the control lock if needed.
Inspect `current`, `$active`, and any unfinished `.next` link. To roll
back, set `candidate` to the previous compatible store script and repeat
the release on the **latest manifest**. Never point `current` at an old
generation. If no renderer accepts the manifest, keep writes paused.

## Withdraw an entry

With writes **unpaused**, run the following as the operator. Set `slug`
to the address to remove. Record the decision independently of this host.

```bash
exec 9<"$control"
flock -x -w 120 9
as_writer "$active" withdraw "$slug"
systemctl start "$name-backup.service"
```

Confirm 404, absence from the index, and inclusion in `reserved` and
`withdrawn.json`. Verify a new independent snapshot includes the slug in
both lists before acknowledging removal. Release with `exec 9<&-`.
If interrupted, repeat the same withdrawal to repair the archive. The
backup reader refuses inconsistent lists. Previous generations and old
backups can retain the body.

## Recover from a snapshot

1. Take only this log offline. Remove `"$control/online"` and run
   `sync -f "$control"`. Check valid routes return 503. Take the control
   lock. If `$root` exists, pause writes as for a release. Stop the timer
   with `systemctl stop "$name-backup.timer"`,
   remove `"$control/backup-enabled"`, and wait for any running backup.
   Preserve the old root and all evidence outside `generations`. Rebuilds
   prune old generations.
2. Validate the snapshot's target, format, and matching lists. Compare
   later snapshots and surviving manifests. Recover the latest confirmed
   Markdown for each slug, including newer entries. Put the reconciled
   format-1 state in a private `state.json`. Start from
   `jq .state "$snapshot" >state.json` under `umask 077`.
   Combine **every** removal from
   all `reserved` and `withdrawn` arrays, surviving `withdrawn.json` files,
   and later operator records into a JSON array `removals.json`. If the
   history is uncertain, stay offline.
3. In that private directory, filter the entries and replace every surviving
   revision, even for unchanged text. Use a fresh directory for each run.

```bash
umask 077
python3 - "$target" <<'PY'
import json, sys, uuid
from pathlib import Path

state = json.loads(Path("state.json").read_text())
removed = json.loads(Path("removals.json").read_text())
if state["target"] != sys.argv[1] or state["format"] != 1:
    raise SystemExit("Incorrect target or format")
reserved = set(state["reserved"] + removed)
state["reserved"] = sorted(reserved)
state["entries"] = [e for e in state["entries"] if e["slug"] not in reserved]
for entry in state["entries"]:
    entry["revision"] = str(uuid.uuid4())
with open("restored.json", "x") as output:
    json.dump(state, output)
PY
```

For a **scratch rehearsal**, skip step 1. Work in a separate shell with
the same target. Set `root` to a new empty writer-owned scratch directory.
Set `active` to a private executable copy of the candidate script with
its `GARDEN_LEARNING_ROOT` assignment changed to that scratch path. Check
both paths before running the seed block below. An environment override
alone cannot redirect the candidate: the script clears its environment.
Inspect the scratch output and stop before touching any service or marker.

For **actual recovery**, keep the control lock held. Ensure no old writer
or backup is running. Quarantine any old root on the same filesystem.
Recreate `$root` empty, mode 0750, owned by `$name:$name`. If the GC root
was lost, restore the link to a compatible pinned writer. As the writer,
seed this empty root while offline. The operator supplies the input via
stdin so the writer needs no access to the backups.

```bash
id=$(cat /proc/sys/kernel/random/uuid)
as_writer sh -ec '
	cd "$1"
	umask 077
	touch paused
	mkdir -m 0750 generations "generations/$2"
	cat >"generations/$2/state.json"
	jq -c .reserved "generations/$2/state.json" >withdrawn.json
	ln -sT "generations/$2" current
	sync -f .
' sh "$root" "$id" <restored.json
as_writer "$active" rebuild
```

Check the regenerated pages and revisions offline. Restore `backup-enabled`,
verify a fresh independent snapshot, and restart the timer. With the control
lock held and writes paused, restore `online` and sync the control filesystem.
Verify every revision on both HTTP views, every withdrawal (404), and the
rest of the site. On failure remove `online` again. Otherwise resume writes
as for a release. In staging, retry removed slugs (`reserved`) and submit a
**changed** edit with the last pre-restore revision (`conflict`). An identical
retry must return `unchanged` with the **new** revision.

## Open public access and enable discovery

After staging passes delivery, backup, recovery, and rollback, provision
`publicKeys` with a different key. Configure `Host garden-learning` with
`User garden-learning` and its own identity. Repeat the host setup with
`name=garden-learning` and `target=public` from the start. Initialize a
fresh root and independent snapshots. Never copy staging state.

Verify the first authorized public entry at `https://0xeljh.com/learning`
and its detail URL from outside the host. Check TLS, HTML, cache headers,
and both revision markers. **Only then** build the approved clean site
revision with `NEXT_PUBLIC_LEARNING_LOG=1 bun run build`. Set it for every
subsequent build. A restart alone cannot change discovery. The disabled
deploy timer and `digital-garden-deploy` are unsuitable for this step:
the script skips equal revisions and otherwise hard-resets the checkout.

After the site cutover, check the navbar, search result, and `/learning`
command. Verify the entry survived the rebuild and individual explanations
stay out of static search and post feeds. To hide discovery, restore the
previous site artifact or rebuild without the flag.
