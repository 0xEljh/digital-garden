import { useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import type { Report, Summary } from "@/lib/dashboard/report";
import { skillInfo } from "@/lib/dashboard/skills";
import { percent, time } from "./display";
import { Handoffs } from "./handoffs";
import { ModelStory } from "./model-story";
import { PeakDays } from "./peak-days";
import styles from "./recap.module.css";

function SkillName({ name }: { name: string }) {
  const { href, description } = skillInfo(name);
  return <Tooltip
    content={href ? description : `${description} No public source available.`}
    openDelay={200} interactive closeOnScroll={false}
    positioning={{ placement: "right", flip: false, overflowPadding: 12, hideWhenDetached: true }}
    contentProps={{
      bg: "surface.panel", color: "text.body", borderWidth: "1px", borderColor: "edge.default",
      maxW: "min(20rem, var(--available-width))", overflowWrap: "anywhere", fontSize: "sm", lineHeight: "1.4", p: 2,
    }}
  >
    {href
      ? <a className={styles.skill} href={href}>{name}</a>
      : <span className={styles.skill} tabIndex={0}>{name}</span>}
  </Tooltip>;
}

function Ranking({ title, rows }: { title: string; rows: Summary["userSkills"] }) {
  const [expanded, expand] = useState(false);
  return <div className={styles.ranking}>
    <h2>{title}</h2>
    {!rows && <p className={styles.note}>Usage unavailable.</p>}
    {rows?.length === 0 && <p className={styles.note}>No recorded uses.</p>}
    <ol aria-label={title}>
      {rows?.slice(0, expanded ? undefined : 6).map(({ name, count }) => <li key={name}>
        <SkillName name={name} />
        <span className={styles.meter}><i style={{ width: `${100 * count / rows[0].count}%` }} /></span>
        <span>{count}</span>
      </li>)}
    </ol>
    {rows && rows.length > 6 && <button type="button" className={styles.reset} aria-expanded={expanded}
      aria-label={`${expanded ? "Collapse" : "Show all"} ${title}`}
      onClick={({ currentTarget, detail }) => {
        expand(!expanded);
        if (!detail) requestAnimationFrame(() => currentTarget.scrollIntoView({ block: "nearest" }));
      }}>
      {expanded ? "Show top six" : `Show all ${rows.length}`}
    </button>}
  </div>;
}

function Breakdown({ title, total, rows }: {
  title: string; total: number; rows: NonNullable<Summary["activity"]>["tools"];
}) {
  const rest = total - rows.reduce((sum, item) => sum + item.seconds, 0);
  const items = rest > .05 ? [...rows, { name: "Unattributed", seconds: rest }] : rows;
  return <div className={`${styles.ranking} ${styles.breakdown}`}>
    <div className={styles.line}><h2>{title}</h2><span>{time(total)}</span></div>
    {total ? <ol aria-label={title}>
      {items.map(({ name, seconds }) => <li key={name}>
        <span>{name}</span>
        <span className={styles.meter}><i style={{ width: `${Math.min(100, 100 * seconds / total)}%` }} /></span>
        <span>{time(seconds)}</span><span>{percent(Math.min(1, seconds / total))}</span>
      </li>)}
    </ol> : <p className={styles.note}>No recorded time.</p>}
  </div>;
}

function Activity({ activity, weeks }: { activity: Summary["activity"]; weeks: number }) {
  return <section className={styles.chapter}>
    <div className={styles.line}>
      <h2>active time</h2>
      {activity && <span>Desktop + phone · {time(activity.seconds)}</span>}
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
        Recorded on {activity.days} of {7 * weeks} days.
        {activity.partialDays > 0 && ` Only one source recorded activity on ${activity.partialDays} ${activity.partialDays === 1 ? "day" : "days"}.`}{" "}
        I combine ActivityWatch with estimated phone use. Overlap counts once, up to 60 minutes an hour.
        Conflicting categories count as Other active. Design includes AI chat. Agent time is separate.
      </p>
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
    {series.some(week => week.reportedWeeks) && <PeakDays summary={summary} />}
    {summary.available && <Handoffs key={summary.range} summary={summary} />}
    {summary.reportedWeeks > 0 &&
      <section className={styles.chapter}>
        {summary.reportedWeeks < summary.expectedWeeks && <p className={styles.note}>
          {summary.reportedWeeks} of {summary.expectedWeeks} weeks reported
        </p>}
        <div className={styles.pair} key={summary.range}>
          <Ranking title="user-invoked skills" rows={summary.userSkills} />
          <Ranking title="agent-invoked skills" rows={summary.agentSkills} />
        </div>
        <p className={styles.note}>Review automation excluded. Deduplicated for subagent calls.</p>
      </section>
    }
    <Activity activity={summary.activity} weeks={pinned === null ? data.period : 1} />
  </>;
}
