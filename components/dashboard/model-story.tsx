import { memo, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { models as stack, type Model } from "@/lib/dashboard/agents";
import type { Summary } from "@/lib/dashboard/report";
import { average, Mark, marks, percent, time, usd } from "./display";
import styles from "./recap.module.css";

function bands(series: Summary[]) {
  const offsets = series.map(() => 0);
  return stack.map(name => {
    const samples = series.map((week, i) => {
      const share = week.models.find(m => m.name === name)?.share ?? 0;
      const top = offsets[i];
      offsets[i] = top + share;
      return { top, share };
    });
    return { name, samples };
  }).filter(layer => layer.samples.some(point => point.share));
}

const Strata = memo(function Strata({ layers, trace }: {
  layers: ReturnType<typeof bands>; trace: Model | null;
}) {
  return <svg className={styles.strata} viewBox="0 0 1000 250" preserveAspectRatio="none" aria-hidden="true">
    {layers.map(({ name, samples }) => {
      const start = Math.max(0, samples.findIndex(point => point.share) - 1);
      const step = 1000 / (samples.length - 1);
      const count = Math.ceil(Math.max(...samples.map(point => point.share)) * 62);
      // Connect equal fractional heights within this band, with horizontal
      // tangents at the weekly samples and shoulders for the end labels.
      function strand(fraction: number) {
        const y = samples.map(({ top, share }) => ((top + share * fraction) * 250).toFixed(2));
        let d = samples[0].share ? `M-400 ${y[0]}H0` : `M${start * step} ${y[start]}`;
        for (let i = start; i < y.length - 1; i++) {
          d += `C${(i + .45) * step} ${y[i]} ${(i + .55) * step} ${y[i + 1]} ${(i + 1) * step} ${y[i + 1]}`;
        }
        return d + "H1400";
      }
      return <g key={name} fill="none" stroke={marks[name].ink} opacity={trace && trace !== name ? .16 : 1}>
        {Array.from({ length: count + 1 }, (_, j) => {
          const edge = !j || j === count;
          return <path key={j} d={strand(j / count)} vectorEffect="non-scaling-stroke"
            strokeWidth={edge ? 1.6 : 1} opacity={edge ? 1 : j % 4 === 1 ? .9 : .58} />;
        })}
      </g>;
    })}
  </svg>;
});

function Trend({ series, active, trace, inspect, pin }: {
  series: Summary[]; active: number | null; trace: Model | null;
  inspect: (index: number | null) => void; pin: (index: number) => void;
}) {
  const plot = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const n = series.length;
  const layers = useMemo(() => bands(series), [series]);
  function nearest(event: PointerEvent) {
    const { left, width } = plot.current!.getBoundingClientRect();
    return Math.max(0, Math.min(n - 1, Math.round((event.clientX - left) / width * (n - 1))));
  }
  function keyDown(event: KeyboardEvent) {
    const i = active ?? -1;
    const keys: Record<string, number> = {
      ArrowLeft: i < 0 ? n - 1 : Math.max(0, i - 1), ArrowDown: Math.max(0, i - 1),
      ArrowRight: Math.min(n - 1, i + 1), ArrowUp: Math.min(n - 1, i + 1),
      Home: 0, End: n - 1,
    };
    if (Object.hasOwn(keys, event.key)) {
      event.preventDefault();
      inspect(null);
      pin(keys[event.key]);
    }
  }
  return <div className={styles.graphic} data-weeks={n} role="slider" tabIndex={0}
    aria-label="Inspect weekly agent time" aria-describedby="slider-help"
    aria-valuemin={n === 2 ? 1 : 0} aria-valuemax={n} aria-valuenow={active === null ? 0 : active + 1}
    aria-valuetext={active === null ? `All ${n} weeks` : series[active].range}
    onKeyDown={keyDown}
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = e.pointerId;
      inspect(nearest(e));
    }}
    onPointerMove={e => {
      if (e.pointerType === "mouse" || drag.current === e.pointerId) inspect(nearest(e));
    }}
    onPointerUp={e => {
      if (e.pointerId !== drag.current) return;
      drag.current = null;
      inspect(null);
      pin(nearest(e));
    }}
    onPointerCancel={() => { drag.current = null; inspect(null); }}
    onPointerLeave={() => inspect(null)}
  >
    <div className={styles.plot} ref={plot} aria-hidden="true" data-tracing={!!trace}>
      <Strata layers={layers} trace={trace} />
      {series.map((week, i) => {
        const here = i === active;
        const end = i === 0 || i === n - 1;
        const showEnd = end && (active === null || n < 12 || Math.abs(active - i) > 2);
        return <div className={styles.tick} key={week.start} style={{ left: `${i * 100 / (n - 1)}%` }}
          data-active={here} data-edge={end} data-minor={!end && i % 3 !== 0}
          data-near={active !== null && !here && Math.abs(active - i) <= 2}>
          {layers.map(({ name, samples }) => {
            const { top, share } = samples[i];
            if (!share) return null;
            const labeled = here || showEnd || trace === name;
            return <span key={name} className={styles.point} data-label={labeled} data-traced={!trace || name === trace}
              style={{ top: `${(top + share / 2) * 100}%`, color: marks[name].ink }}>
              <Mark name={name} />
              {labeled && <><span className={styles.pointName}>{marks[name].label}</span>
                <span className={styles.pointValue}>{percent(share)}</span></>}
            </span>;
          })}
          <span className={styles.week}>{week.start}{n === 2 && i === 0 && " · prior"}</span>
        </div>;
      })}
    </div>
  </div>;
}

export function ModelStory({ current, series, pinned, pin }: {
  current: Summary; series: Summary[]; pinned: number | null; pin: (i: number | null) => void;
}) {
  const [preview, inspect] = useState<number | null>(null);
  const [model, select] = useState<Model | null>(null);
  const [hovered, highlight] = useState<Model | null>(null);
  const active = preview ?? pinned;
  const detail = active === null ? current : series[active];
  const measured = detail.seconds === null ? "—" : time(detail.seconds);
  const label = active === null && series.length > 1 ? `All ${series.length} weeks` : detail.range;
  const trace = hovered ?? model;
  const trend = series.length > 1 && current.models.length > 0;
  const comparing = series.length === 2;
  const initial = comparing ? 1 : null;
  const resettable = pinned !== initial || model !== null;
  function reset() {
    inspect(null);
    pin(initial);
    select(null);
    highlight(null);
  }
  function step(direction: 1 | -1) {
    if (pinned === null) pin(direction === 1 ? 0 : series.length - 1);
    else pin((pinned + direction + series.length) % series.length);
  }
  return <section className={styles.story} onKeyDown={e => {
    if (e.key === "Escape") reset();
  }}>
    <div className={styles.line}>
      <h2>Weekly share of agent time</h2>
      {trend && <span className={styles.instruct}>← → Select a week</span>}
    </div>
    {trend && <>
      <span className={styles.hidden} id="slider-help">Use the arrow keys to compare weeks. Escape restores the period totals.</span>
      <Trend {...{ series, active, trace, inspect, pin }} />
    </>}
    <div className={styles.inspector}>
      <div className={`${styles.columns} ${styles.totals}`}>
        <div className={styles.controls}>
          {series.length > 1 && <button type="button" aria-label="Previous week" onClick={() => step(-1)}
            disabled={comparing && pinned === 0}>←</button>}
          <button className={styles.reset} type="button" disabled={!resettable} onClick={reset}
            aria-label={resettable ? `Reset to ${current.range}` : label}>
            {label}{resettable && <span aria-hidden="true"> ×</span>}
          </button>
          {series.length > 1 && <button type="button" aria-label="Next week" onClick={() => step(1)}
            disabled={comparing && pinned === 1}>→</button>}
        </div>
        <span><small>Agent time</small>{measured}</span>
        <span><small>Avg / run</small>{average(detail.averageSeconds)}</span>
        <span><small>API estimate</small>{usd(detail.apiMicros)}</span>
      </div>
      <span className={styles.hidden} role="status">
        {label}: {detail.available ? `${measured} of agent work, ${average(detail.averageSeconds)} per run, ${usd(detail.apiMicros)} API estimate.` : "Agent time unavailable."}
      </span>
      {detail.available && current.models.length > 0 && <>
      <div className={`${styles.columns} ${styles.key}`} aria-hidden="true">
        <span>Model</span><span>Share</span><span>Time</span><span>API est.</span>
      </div>
      {[...current.models].sort((a, b) => b.seconds - a.seconds).map(({ name }) => {
        const m = detail.models.find(row => row.name === name)!;
        const mean = average(m.averageSeconds);
        return <button key={name} className={`${styles.columns} ${styles.row}`} type="button"
          aria-label={`Trace ${name}: ${percent(m.share)} of agent time, ${time(m.seconds)}, ${mean} per run, ${usd(m.apiMicros)} API estimate`}
          aria-pressed={name === model} data-highlight={trace === name}
          onPointerEnter={e => { if (e.pointerType === "mouse") highlight(name); }}
          onPointerLeave={() => highlight(null)}
          onFocus={e => { if (e.currentTarget.matches(":focus-visible")) highlight(name); }}
          onBlur={() => highlight(null)}
          onClick={() => { select(model === name ? null : name); highlight(null); }}>
          <span className={styles.id}><Mark name={name} /><span className={styles.long}>{name}</span>
            <span className={styles.meter}><i style={{ width: `${m.share * 100}%`, background: marks[name].ink }} /></span>
          </span>
          <span>{percent(m.share)}</span><span>{time(m.seconds)}</span>
          <span className={styles.avg}>{mean}</span>
          <span>{usd(m.apiMicros)}</span>
        </button>;
      })}
      </>}
    </div>
    <div className={styles.notes}>
      <span>{!detail.reportedWeeks ? "No agent report for this week." : <>
        {!detail.available && "Agent time unavailable. "}
        Measured {detail.measuredRuns.toLocaleString("en-US")} of {detail.completedRuns.toLocaleString("en-US")} completed runs.
        {detail.reportedWeeks < detail.expectedWeeks && ` Reports for ${detail.reportedWeeks} of ${detail.expectedWeeks} weeks.`}
      </>}</span>
      <span>Timed work only. Parallel runs count separately.</span>
      <span>{detail.apiMicros === null ? "— API estimate unavailable" : "Estimated API cost · not actual spend"}</span>
    </div>
  </section>;
}
