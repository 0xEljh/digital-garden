import { useState } from "react";
import type { Report, Summary } from "@/lib/dashboard/report";
import { percent, time } from "./display";
import { Handoffs } from "./handoffs";
import { ModelStory } from "./model-story";
import styles from "./recap.module.css";

function Ranking({ title, rows }: { title: string; rows: Summary["userSkills"] }) {
  const [expanded, expand] = useState(false);
  return <div className={styles.ranking}>
    <h2>{title}</h2>
    {!rows && <p className={styles.note}>Usage unavailable.</p>}
    {rows?.length === 0 && <p className={styles.note}>No recorded uses.</p>}
    <ol aria-label={title}>
      {rows?.slice(0, expanded ? undefined : 6).map(({ name, count }) => <li key={name}>
        <span>{name}</span>
        <span className={styles.meter}><i style={{ width: `${100 * count / rows[0].count}%` }} /></span>
        <span>{count}</span>
      </li>)}
    </ol>
    {rows && rows.length > 6 && <button type="button" className={styles.reset} aria-expanded={expanded}
      aria-label={`${expanded ? "Collapse" : "Show all"} ${title}`} onClick={() => expand(!expanded)}>
      {expanded ? "Show top six" : `Show all ${rows.length}`}
    </button>}
  </div>;
}

function Breakdown({ title, total, rows }: {
  title: string; total: number; rows: NonNullable<Summary["activity"]>["tools"];
}) {
  return <div className={`${styles.ranking} ${styles.breakdown}`}>
    <div className={styles.line}><h2>{title}</h2><span>{time(total)}</span></div>
    {total && rows.length ? <ol aria-label={title}>
      {rows.slice(0, 5).map(({ name, seconds }) => <li key={name}>
        <span>{name}</span>
        <span className={styles.meter}><i style={{ width: `${Math.min(100, 100 * seconds / total)}%` }} /></span>
        <span>{time(seconds)}</span><span>{percent(Math.min(1, seconds / total))}</span>
      </li>)}
    </ol> : <p className={styles.note}>{total ? "Breakdown unavailable." : "No recorded time."}</p>}
  </div>;
}

function Activity({ activity }: { activity: Summary["activity"] }) {
  return <section className={styles.chapter}>
    <div className={styles.line}>
      <h2>active time</h2>
      {activity && <span>{time(activity.seconds)}</span>}
    </div>
    {activity ? <>
      <div className={styles.rail} aria-hidden="true">
        {activity.segments.map(segment => <i key={segment.name} style={{ flex: segment.seconds }} />)}
      </div>
      <dl className={styles.segments}>
        {activity.segments.map(segment => <div key={segment.name}>
          <dt>{segment.name}</dt><dd>{time(segment.seconds)} <span>
            {percent(activity.seconds ? segment.seconds / activity.seconds : 0)}
          </span></dd>
        </div>)}
      </dl>
      <div className={styles.pair}>
        <Breakdown title="dev tools" rows={activity.tools} total={activity.devSeconds} />
        <Breakdown title="AI chat" rows={activity.chats} total={activity.chatSeconds} />
      </div>
    </> : <p className={styles.note}>No activity report for this period.</p>}
  </section>;
}

export function Recap({ data }: { data: Report }) {
  const { current, series } = data;
  const initial = data.period === 1 && series.length === 2 ? 1 : null;
  const [pinned, pin] = useState<number | null>(initial);
  const summary = pinned === null ? current : series[pinned];
  return <>
    <ModelStory {...{ current, series, initial, pinned, pin }} />
    {summary.available && <Handoffs key={summary.range} summary={summary} />}
    {summary.reportedWeeks > 0 &&
      <section className={styles.chapter}>
        <p className={styles.note}>
          {summary.range} UTC
          {summary.reportedWeeks < summary.expectedWeeks && ` · ${summary.reportedWeeks} of ${summary.expectedWeeks} weeks reported`}
          {" · Each ranking uses its own scale."}
        </p>
        <div className={styles.pair} key={summary.range}>
          <Ranking title="user-invoked skills" rows={summary.userSkills} />
          <Ranking title="agent-invoked skills" rows={summary.agentSkills} />
        </div>
        <p className={styles.note}>
          I count a skill once per message I send, including recognized slash commands.
          Agent counts show how many primary threads used each skill in this period.
          Full-workflow workers count separately. Helpers count with their parent.
          Only public names appear here. Standalone PR maintenance is excluded.
        </p>
      </section>
    }
    <Activity activity={summary.activity} />
  </>;
}
