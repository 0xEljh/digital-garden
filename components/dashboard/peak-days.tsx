import type { Summary } from "@/lib/dashboard/report";
import { time, usd } from "./display";
import recap from "./recap.module.css";
import styles from "./peak-days.module.css";

type Peak = NonNullable<Summary["peaks"]["time"]>;

function DayRing({ values, value }: Peak) {
  // A day occupies the same angle even if its measurement is missing.
  const step = 360 / values.length;
  return <svg viewBox="-54 -54 108 108" aria-hidden="true">
    <circle r="20" fill="none" stroke="var(--rule)" />
    {values.map((amount, i) => {
      if (amount === null) return null;
      const length = value ? 26 * amount / value : 0;
      const radius = 21 + length / 2;
      const circumference = 2 * Math.PI * radius;
      return <g key={i} transform={`rotate(${i * step - 90})`}>
        <circle r={radius} fill="none" stroke="currentColor" strokeWidth={length}
          strokeDasharray={`${circumference * .75 / values.length} ${circumference}`}
          transform={`rotate(${-step * .375})`} opacity={amount === value ? 1 : .52} />
        {amount === value && <circle cx={25 + length} r="2" fill="currentColor" />}
      </g>;
    })}
  </svg>;
}

function Metric({ title, peak, format }: {
  title: string; peak: Peak | null; format: (n: number) => string;
}) {
  return <div className={styles.metric}>
    {peak && <DayRing {...peak} />}
    <dl>
      <dt>{title}</dt>
      <dd>
        {peak ? <>
          <strong>{format(peak.value)}</strong>
          {peak.date}{peak.ties > 1 && ` · ${peak.ties} days tied`}
        </> : "Unavailable"}
      </dd>
    </dl>
  </div>;
}

export function PeakDays({ summary }: { summary: Summary }) {
  const { peaks, reportedWeeks, expectedWeeks, seconds, range } = summary;
  return <section className={styles.peaks} aria-labelledby="peak-days">
    <header className={recap.line}>
      <h2 id="peak-days" className={recap.usageHeading}>Peak days</h2>
      <span>{range} UTC{peaks.weeks > 0 && peaks.weeks < reportedWeeks &&
        ` · Daily totals for ${peaks.weeks} of ${expectedWeeks} weeks`}</span>
    </header>
    {peaks.time ?
      <div className={styles.pair}>
        <Metric title="Agent hours" peak={peaks.time} format={time} />
        <Metric title="API estimate" peak={peaks.estimate} format={usd} />
      </div>
      : <p className={recap.note}>{seconds === 0 ? "No completed runs." : "Daily totals unavailable."}</p>}
  </section>;
}
