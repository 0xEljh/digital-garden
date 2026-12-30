# Update the time accounting dashboard

`/dashboard` reads local reports on each request. The page can show agent
time and combined desktop and phone activity independently. A missing or invalid report makes
that part unavailable.

## Try the sample locally

Run `DASHBOARD_FIXTURE=1 bun run dev`. Open `/dashboard` and look for
**Sample data** beside the date. The server reads both reports from
`tests/fixtures/dashboard/` instead of `data/`. Restart without the variable
to use your own reports. The sample prices are illustrative.

Select **1 week** to compare the latest week with the preceding week.
Select **4 weeks** or **12 weeks** to see totals. Hover over a week to
preview it. Click, tap, or use the chart's arrow keys to select that week
for all sections. Press **Escape** on the chart to restore the period.

To test browser history on desktop and mobile, run `bun run test:e2e recap.e2e.ts`.
Playwright starts a server with sample data. If you already run a server on
port 3000, stop it or restart it with `DASHBOARD_FIXTURE=1` before the test.

## Automate weekly agent totals

Run the exporter on the workstation that records T3 usage. It needs Python
3.11+, SQLite with JSON support, Bun, and read access to
`~/.t3/userdata/statev2.sqlite`, `~/.local/share/opencode/opencode.db` and
`~/.claude/projects`. Set `cleanupPeriodDays` in Claude Code to more than 90.
Pruning transcripts can reduce totals and trigger the coverage checks below.
The exporter logs and skips invalid JSON lines. If a parsed record lacks
required fields, the export can fail. Check the service journal and repair
the source or update the reader before retrying.

The systemd user session needs noninteractive SSH access to `sleeper-service`.
The server needs Bun, `flock`, the garden checkout at `~/digital-garden` and
a valid `data/dashboard.json` from the manual import below.
The receiver writes the report with mode `0600`. Run the dashboard as the
same user that receives the SSH upload.

From the repository root, preview the last 12 completed UTC weeks (starting
no earlier than 19 October 2026). To reproduce an older report, add
`--through YYYY-MM-DD` with the Monday **after** its last week.

```sh
python3 -B scripts/agent_recap/export.py > /tmp/agent-report.json
```

Compare the validated JSON with the existing report before enabling delivery.
Install a standalone copy so switching branches cannot change the running job.
Repeat this step after changing the exporter or dashboard validator. If the
change adds a model or field, deploy the dashboard first: the server rejects
names it does not know.

```sh
dest="$HOME/.local/share/digital-garden/agent-recap"
install -Dm644 -t "$dest/scripts/agent_recap" scripts/agent_recap/{export.py,usage.py,helpers.py,skills.py,receive.js}
install -Dm644 -t "$dest/lib/dashboard" lib/dashboard/{agents.ts,skills.ts}
install -Dm644 -t "$HOME/.config/systemd/user" scripts/agent_recap/garden-agent-recap.{service,timer}
systemctl --user daemon-reload
systemctl --user start garden-agent-recap.service
systemctl --user enable --now garden-agent-recap.timer
```

The first check after Monday 00:00 UTC rebuilds the window. The timer
checks hourly at :05, catches up after downtime, and skips weeks already
delivered. If a week has no completions, the exporter waits for a T3 run
requested after the cutoff to confirm the source is current. Only validated
aggregates cross SSH. The server rejects an out-of-date window or fewer
completed, measured, or priced runs in any overlapping week. It replaces
the file atomically. A failed check leaves the previous report in place.

Check the agent date separately from the page heading: desktop activity
can advance while the workstation is offline. To inspect delivery, run:

```sh
systemctl --user list-timers garden-agent-recap.timer
journalctl --user -u garden-agent-recap.service -n 20
ssh sleeper-service 'jq ".weeks[-1] | {start,completedRuns}" digital-garden/data/dashboard.json'
```

Late records enter the next weekly rebuild. To resend immediately, run
`python3 -B ~/.local/share/digital-garden/agent-recap/scripts/agent_recap/export.py --publish`.
This bypasses the local success marker, not server validation. To pause,
run `systemctl --user disable --now garden-agent-recap.timer` and stop any
active `garden-agent-recap.service`. For a reviewed downward correction,
pause delivery and use the manual import on the server before resuming.

## Import weekly agent totals

1. Prepare a JSON file outside the public directory. Use the following
   example as the shape for one week. Use the same standard list prices
   across all weeks. If you change the pricing basis, record the new source
   and snapshot date in step 3 and recalculate all weeks together.

   ```json
   {
     "version": 3,
     "weeks": [{
        "start": "2025-01-06",
        "completedRuns": 3,
       "models": {
         "Claude Opus 5.5": {
           "seconds": 720, "runs": 2,
           "pricing": [{
             "runs": 2,
             "tokens": [100000, 300000, 20000, 5000],
             "usdPerMillion": [5, 0.50, 6.25, 25]
           }]
         },
         "GPT-6.1 Sol": {
           "seconds": 180, "runs": 1,
           "pricing": []
         }
       },
       "handoffs": [{"from": "Claude Opus 5.5", "to": "GPT-6.1 Sol", "count": 1}],
       "unresolved": 0,
       "userSkills": {"design-docs": 1},
       "agentSkills": {"research": 2},
       "returningAgents": {}
     }]
   }
   ```

2. Include 1 to 12 consecutive completed Monday–Sunday weeks in UTC, oldest
   first. Assign each completed run to the week it ended. Merge overlapping
   active intervals within each run. Exclude idle time and waits for approval
   or other agents. Sum active seconds across runs, including parallel work.
   Count every agent, including subagents that a run starts natively.
   A subagent counts as one run in each week it was active, on its last
   active day that week, even if its parent resumes it. Include nested
   subagents. A T3 delegated task already has its own run, so count it once.
   Count a subagent's replies even if its parent later fails or is cancelled.
   Omit subagents that never produced a reply. Exclude sessions that did not
   start from a T3 run.
   Set `completedRuns` to the number of completed runs **before** excluding
   unrecognized models or runs without reliable timings. Report only measured
   runs in `models`. If a model's entire week rounds to zero seconds, keep
   its completions only in `completedRuns`. If no models qualify, the dashboard
   shows unavailable time.
   For a known idle week use `completedRuns: 0`, empty objects for `models`,
   `userSkills`, `agentSkills`, and `returningAgents`, an empty `handoffs` array,
   and `unresolved: 0`.
3. Group measured runs with complete usage by rate in `pricing`. Include a run
   in at most one group. Supply four disjoint token counts and matching USD
   rates per million tokens: fresh input, cache reads, cache writes, and output.
   Use zero for a known unused category. Omit runs with unknown costs from
   `pricing`. Use `[]` if none qualify. The importer rounds once per model
   per week. The page sums known estimates and flags partial timing or
   pricing coverage. A dash means unavailable. An idle week costs zero.

   For the 28 Dec 2026 LiteLLM snapshot, use standard rates without speed,
   context, or extended cache premiums. Price a T3 run from its own usage
   if it has a single complete turn. Price each subagent separately from its
   native replies, and only if every reply has usage from one model. Exclude
   tool fees.
   These estimates compare weeks at fixed rates. They do not describe invoices.
   Claude Code subagent time comes from transcripts, which include the wait
   for each reply's first token. T3 omits that wait when it times a main
   agent. Compare Claude subagents with other agents by API estimate.
4. Count each confirmed cross-model T3 task once in its sender–executor pair.
   Exclude native subagents.
   Both models must appear in that week. Put unlinked tasks in `unresolved`.
   Keep model versions separate. The model list controls the
   stacking order; add a matching mark in `components/dashboard/display.tsx`.
5. Count skills from measured runs, including T3 child runs, in the week the
   run finished. Exclude standalone PR maintenance sessions and their descendants.
   Keep scheduled tasks and PR notifications within T3 conversations.

   - `userSkills`: Count each skill once per human message. Match an explicit
     `$name` to a unique attachment, successful skill call, or successful read
     of that skill's `SKILL.md` after the request in the same run. For a leading
     slash command, verify the provider expanded the command template with
     the same arguments. Skip literal deliveries, prose mentions, and ambiguous
     matches. Never reuse evidence across messages.
   - `agentSkills`: Make a private set of primary threads per skill per week.
     Include completed and failed skill calls and confirmed agent-authored
     invocations. Count provider-native calls without a T3 run in the week
     the call finished. Assign specialists and native helpers to the nearest
     primary thread. Treat independent full-workflow workers as primary threads.
     Five PR helpers under one primary count once. Ten independent workers
     that use the skill count ten times. Publish only the set sizes.
   - `returningAgents`: For each thread and skill, find its most recent earlier
     week in this snapshot. Group returns by that week and skill. For example,
     `{"2025-01-06": {"research": 1}}` means one current user of `research`
     last used it in the week of 6 January. Omit returns from outside the
     snapshot. Recompute the whole snapshot when it rolls or data changes.
     The page subtracts only returns from within the selected period.

   Use only public names from `lib/dashboard/skills.ts`. Unknown labels and
   extra fields fail validation. For each ranking, use `{}` for no recorded
   uses and `null` for missing telemetry. If any reported week has `null`,
   the period shows that ranking as unavailable. You can still select a week
   with data. Select **Show all** to expand a ranking beyond six names.
6. From the repository root, run `bun scripts/import-dashboard.ts normalized.json`.
   A successful import replaces `data/dashboard.json` with the validated
   weeks. Each model now contains `seconds`, `runs`, `pricedRuns`, and `apiMicros` (estimated
   USD in millionths, or `null`). Token counts and prices stay out of this file.
   You can supply this aggregate directly. Reload `/dashboard` to verify
   the date range and totals.

## Include peak days

If you have run-level evidence, add `daily` to each week that you can
reconstruct. Both the normalized input and the public report accept the
same seven entries in order, Monday through Sunday. For the example above,
suppose the two priced runs finished on Monday and the other on Wednesday:

```json
{
  "daily": [
    {"completedRuns":2, "runs":2, "seconds":720, "pricedRuns":2, "apiMicros":900000},
    {"completedRuns":0, "runs":0, "seconds":0, "pricedRuns":0, "apiMicros":null},
    {"completedRuns":1, "runs":1, "seconds":180, "pricedRuns":0, "apiMicros":null},
    {"completedRuns":0, "runs":0, "seconds":0, "pricedRuns":0, "apiMicros":null},
    {"completedRuns":0, "runs":0, "seconds":0, "pricedRuns":0, "apiMicros":null},
    {"completedRuns":0, "runs":0, "seconds":0, "pricedRuns":0, "apiMicros":null},
    {"completedRuns":0, "runs":0, "seconds":0, "pricedRuns":0, "apiMicros":null}
  ]
}
```

1. Assign a run's entire measured time and estimated price to the UTC day
   it finished. A run that ends exactly at midnight belongs to the new day.
   Parallel work can add up to more than 24 hours.
2. Count all completions in `completedRuns`, measured runs in `runs`, and
   measured runs with known prices in `pricedRuns`. Set `apiMicros` to
   `null` when `pricedRuns` is zero. A priced run can have a zero estimate.
3. For each model, sum the unrounded time and price by day. Round each
   weekly total to the nearest second or microdollar, with halves up.
   Round the daily amounts down. To match the weekly total, give one unit
   each to the days with the largest fractional parts, earliest first on
   ties. Sum across models. The importer checks all five weekly totals.
4. If you lack daily evidence, omit `daily`. Never divide weekly totals
   across days. **Peak days** compares only weeks with daily reports and
   shows their coverage when some are missing. Weekly totals stay intact.

The two rings compare days independently, clockwise from the start of
the selection. Only measured days compete for agent time. Only days with
priced runs compete for the API estimate. Each ring marks its highest days
and lists the earliest date and tie count. The page compares seconds and
microdollars before it rounds the display to minutes and cents. Selecting a
week updates both rings. **Escape** restores the selected period.

## Combine desktop and phone activity

On the machine that receives the raw watcher exports, run this from the garden
root with Python 3.11 or later. Point `--scripts-dir` at the directory containing
the host's `aw_common.py`, `aw_analytics_export.py` and `aw-data/`:

```sh
python3 scripts/export-desktop.py --scripts-dir "$HOME/dotfiles/scripts"
```

The exporter reads the phone `life_events` SQLite database in read-only mode.
Use `--phone-db PATH` to override the default
`~/.local/state/personal-telegram-bot/life_events.sqlite3`.
The command replaces `data/desktop.json` atomically. It exports the 12 weeks
before the current UTC Monday. To replay a period, pass `--through YYYY-MM-DD`
with the Monday **after** the last week. The report contains `version: 2`,
`timezone: "UTC"`, `through` and `daily`. Each day includes `period.start_date`
and seconds for `dev_time`, `planning_time`, `ai_chat_time` and `total_active_time`.
The reader ignores older analytics files because they can include phones and
use a different time zone.

Desktop time requires a foreground window and a non-away interval on the
same host. Web activity also requires the matching browser family in front.
For example, Zen uses the Firefox watcher. If that watcher reports both a
known tool and an unrelated or unreadable tab, the overlap counts as Other active.
An allowlisted T3 Code site counts as Dev. `t3.chat` counts as AI chat in Design.

Phone time runs from a foreground event to the next event, up to one hour.
For the last event in a day's query, use the end of its clock hour.
System and launcher events end the previous app without adding time.
Both `T3 Code` and `T3 Code (Alpha)` count as Dev. If the phone switches to
Chrome, the T3 Code interval ends. Chrome alone counts as Other active.

To replay a historical correction, keep a private `t3-history.json` beside
the output file. Set `intervals` to sorted, non-overlapping pairs of timestamps
like `["2025-02-02T23:59:55Z", "2025-02-03T00:00:30Z"]`. Use `Z` or an
offset like `+08:00` and at most six fractional digits for seconds.
Each pair includes its start and excludes its end.
Set `share` to the fraction of eligible time to move from Other active to
T3 Code (greater than zero and at most one). Only phone Chrome time inside
those intervals qualifies. Any desktop reporting non-away rules it out.
The exporter creates no new windows. To export measured time alone, write
the report to a directory without this file.

Count overlapping intervals once across all devices. This limits each hour
to 60 minutes. Conflicting categories count as Other active. Design includes
AI chat. Days with activity from only one source have `partial: true`.
Days with no qualifying intervals stay missing. Even a day with both sources
can have gaps.

Use only names from `lib/dashboard/foreground.json` in `dev_tools_breakdown`
and `ai_chats_breakdown`. Each entry contains `name` and `seconds`. Shares
use all Dev time or all AI chat time as the denominator. Recap shows the
top five names in each group for the selection. The home page shows
the top three in each group for the last completed week. The first request
after 20 minutes triggers a background refresh.
