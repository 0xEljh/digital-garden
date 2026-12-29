# Update the time accounting dashboard

`/dashboard` reads local reports on each request. The page can show agent
time and ActivityWatch time independently. A missing or invalid report makes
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

## Import weekly agent totals

1. Prepare a JSON file outside the public directory. Use the following
   example as the shape for one week. Replace its example prices with your
   model's API rates for that week.

   ```json
   {
     "version": 2,
     "weeks": [{
        "start": "2025-01-06",
        "completedRuns": 3,
       "models": {
         "Claude Opus 5.5": {
           "seconds": 720, "runs": 2,
           "tokens": [100000, 300000, 20000, 5000],
           "usdPerMillion": [5, 0.50, 6.25, 25]
         },
         "GPT-6.1 Sol": {
           "seconds": 180, "runs": 1,
           "tokens": null, "usdPerMillion": null
         }
       },
       "handoffs": [{"from": "Claude Opus 5.5", "to": "GPT-6.1 Sol", "count": 1}],
       "unresolved": 0,
       "userSkills": {"design-docs": 1},
       "agentSkills": {"research": 2}
     }]
   }
   ```

2. Include 1 to 12 consecutive completed Monday–Sunday weeks in UTC, oldest
   first. Assign each completed run to the week it ended. Merge overlapping
   active intervals within each run. Exclude idle time and waits for approval
   or other agents. Sum active seconds across runs, including parallel work.
   Set `completedRuns` to the number of completed runs **before** excluding
   unrecognized models or runs without reliable timings. Report only measured
   runs in `models`. If none qualify, the dashboard shows unavailable time.
   For a known idle week use `completedRuns: 0`, empty objects for `models`,
   `userSkills`, and `agentSkills`, an empty `handoffs` array, and `unresolved: 0`.
3. Use four disjoint token counts and matching USD prices per million tokens,
   in this order: fresh input, cache reads, cache writes, output. Use zero
   for a known unused bucket. If you lack usage or prices, set both fields
   to `null`. Do the same if pricing tiers or cache write durations vary and
   four rates cannot represent the week. The page marks missing estimates
   with a dash and withholds period costs when coverage is incomplete.
4. Count each confirmed cross-model task once in its sender–executor pair.
   Both models must appear in that week. Put unlinked tasks in `unresolved`.
   Keep model versions separate. The model list controls the
   stacking order; add a matching mark in `components/dashboard/display.tsx`.
5. Count skills from measured runs, including T3 child runs, in the week the
   run finished. Exclude standalone PR maintenance sessions and their descendants.
   Keep scheduled tasks and PR notifications within T3 conversations.

   - `userSkills`: Count each distinct skill attached to a human chat message
     once. Match the `$name` in the message to a recorded OpenCode attachment
     in the same session during that run. Skip ambiguous matches and never
     reuse an attachment. Text and slash commands alone do not confirm a load.
   - `agentSkills`: Count each completed or failed `skill` tool call once.
     Include calls from provider-native subagents without a T3 run ID. Count
     each distinct native tool item in the UTC week the call finished, even
     if several runs used the same subagent. Do not infer parent time or
     handoffs from those calls. Chat attachments are not tool calls.

   Use only public names from `lib/dashboard/agents.ts`. Unknown labels and
   extra fields fail validation. For each ranking, use `{}` for no recorded
   uses and `null` for missing telemetry. If any reported week has `null`,
   the period shows that ranking as unavailable. You can still select a week
   with data. The page shows up to six names per ranking.
6. From the repository root, run `bun scripts/import-dashboard.ts normalized.json`.
   A successful import replaces `data/dashboard.json` with the validated
   weeks. Each model now contains `seconds`, `runs`, and `apiMicros` (estimated
   USD in millionths, or `null`). Token counts and prices stay out of this file.
   You can supply this aggregate directly. Reload `/dashboard` to verify
   the date range and totals.

## Include ActivityWatch time

On the machine that receives the raw watcher exports, run this from the garden
root with Python 3.11 or later. Point `--scripts-dir` at the directory containing
the host's `aw_common.py`, `aw_analytics_export.py` and `aw-data/`:

```sh
python3 scripts/export-desktop.py --scripts-dir "$HOME/dotfiles/scripts"
```

The command replaces `data/desktop.json` atomically. It exports the 12 weeks
before the current UTC Monday. To replay a period, pass `--through YYYY-MM-DD`
with the Monday **after** the last week. The report contains `version: 1`,
`timezone: "UTC"`, `through` and `daily`. Each day includes `period.start_date`
and seconds for `dev_time`, `planning_time`, `ai_chat_time` and `total_active_time`.
The reader ignores older analytics files because they can include phones and
use a different time zone.

Time counts when a foreground window and a non-away interval overlap on the
same desktop. Simultaneous desktops count once. Design includes AI chat.
Conflicting Dev and Design intervals count as Other active. Missing days stay
missing, and even observed days can be incomplete. The dashboard aligns both
reports by UTC date and identifies gaps in the selected period.

Rebuild the home page to refresh its status preview after an export. It uses
the last completed desktop week. Optional `dev_tools_breakdown` entries on
each day can supply `name` and `seconds` for Editor, Terminal, Browser or IDE.
The exporter omits this list. `/dashboard` reads durations on each request.
