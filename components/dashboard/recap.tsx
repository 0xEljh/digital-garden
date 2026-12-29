import { useState } from "react";
import type { Report, Summary } from "@/lib/dashboard/report";
import { percent, time } from "./display";
import { Handoffs } from "./handoffs";
import { ModelStory } from "./model-story";
import styles from "./recap.module.css";

function Ranking({ title, rows }: { title: string; rows: Summary["userSkills"] }) {
  return <div className={styles.ranking}>
    <h2>{title}</h2>
    {!rows && <p className={styles.note}>Usage unavailable.</p>}
    {rows?.length === 0 && <p className={styles.note}>No recorded uses.</p>}
    <ol aria-label={title}>
      {rows?.map(({ name, count }) => <li key={name}>
        <span>{name}</span>
        <span className={styles.meter}><i style={{ width: `${100 * count / rows[0].count}%` }} /></span>
        <span>{count}</span>
      </li>)}
    </ol>
  </div>;
}

function Desktop({ activity, weeks }: { activity: Summary["activity"]; weeks: number }) {
  return <section className={styles.chapter}>
    <div className={styles.line}>
      <h2>active desktop time</h2>
      {activity && <span>ActivityWatch · {time(activity.seconds)}</span>}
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
      <p className={styles.note}>
        Recorded on {activity.days} of {7 * weeks} days. Uploads can miss activity.{" "}
        Design includes {time(activity.chatSeconds)} of AI chat. Desktop and agent time can overlap.
      </p>
    </> : <p className={styles.note}>No ActivityWatch report for this period.</p>}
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
        <div className={styles.pair}>
          <Ranking title="user-invoked skills" rows={summary.userSkills} />
          <Ranking title="agent-invoked skills" rows={summary.agentSkills} />
        </div>
        <p className={styles.note}>
          I count each skill I attach in OpenCode once per message.
          Agent counts include successful and failed calls by primary agents, T3 subagents and provider-native subagents.
          Only public skill names appear here. Standalone PR maintenance is excluded.
        </p>
      </section>
    }
    <Desktop activity={summary.activity} weeks={pinned === null ? data.period : 1} />
  </>;
}
