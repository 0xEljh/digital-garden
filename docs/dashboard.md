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
     "version": 1,
     "weeks": [{
       "start": "2025-01-06",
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
       "skills": {"research": 2},
       "commands": {"/design": 1}
     }]
   }
   ```

2. Include 1 to 12 consecutive completed Monday–Sunday weeks in UTC, oldest
   first. Assign each completed run to the week it ended. Merge overlapping
   active intervals within each run. Exclude idle time and waits for approval
   or other agents. Sum active seconds across runs, including parallel work.
   Omit unused models. For a known idle week use empty objects for `models`,
   `skills`, and `commands`, an empty `handoffs` array, and `unresolved: 0`.
3. Use four disjoint token counts and matching USD prices per million tokens,
   in this order: fresh input, cache reads, cache writes, output. Use zero
   for a known unused bucket. If you lack usage or prices, set both fields
   to `null`. The page marks the affected estimates with a dash.
4. Count each confirmed cross-model task once in its sender–executor pair.
   Both models must appear in that week. Put unlinked tasks in `unresolved`.
   Count skill calls and slash commands independently. Use only public names
   from `lib/dashboard/agents.ts`. Unknown labels and extra fields fail
   validation. To add a model, also give it a mark and stacking position in
   `components/dashboard/display.tsx` and `components/dashboard/model-story.tsx`.
5. From the repository root, run `bun scripts/import-dashboard.ts normalized.json`.
   A successful import replaces `data/dashboard.json` with the validated
   weeks. Each model now contains `seconds`, `runs`, and `apiMicros` (estimated
   USD in millionths, or `null`). Token counts and prices stay out of this file.
   You can supply this aggregate directly. Reload `/dashboard` to verify
   the date range and totals.

## Include ActivityWatch time

Use the site's existing public ActivityWatch export in `data/aw_analytics.json`
or `data/YYMMDD_aw_analytics.json`. The newest dated filename takes priority.
Provide one entry per reported date in `daily`. Use `period.start_date`
(`YYYY-MM-DD`) and the `seconds` field of each `summary` item: `dev_time`,
`planning_time`, `ai_chat_time`, and `total_active_time`.

Count desktop time once across devices. Include AI chat in planning (Design).
The remaining active time after Dev and Design appears as Other active.
The page matches report dates to the selected weeks and flags partial coverage.
Without an agent report, it uses the week of the latest desktop report.

The home page's status preview uses the most recent seven days at build
time. If you supply `dev_tools_breakdown` on each day, its top four tool
names and percentages appear there. Supply only public tool names and
`seconds` in this optional list. `/dashboard` uses only the durations above.
