import { memo, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { models as stack, type Model } from "@/lib/dashboard/agents";
import type { Summary } from "@/lib/dashboard/report";
import { average, Mark, marks, percent, time, usd } from "./display";
import styles from "./recap.module.css";

function bands(series: Summary[]) {
  const offsets = series.map(() => 0);
  return stack.map(name => {
    const samples = series.map((week, i) => {
      if (!week.available) return null;
      const share = week.models.find(m => m.name === name)?.share ?? 0;
      const top = offsets[i];
      offsets[i] = top + share;
      return { top, share };
    });
    return { name, samples };
  }).filter(layer => layer.samples.some(point => point?.share));
}

const Strata = memo(function Strata({ layers, trace }: {
  layers: ReturnType<typeof bands>; trace: Model | null;
}) {
  return <svg className={styles.strata} viewBox="0 0 1000 250" preserveAspectRatio="none" aria-hidden="true">
    {layers.map(({ name, samples }) => {
      const step = 1000 / (samples.length - 1);
      const count = Math.ceil(Math.max(...samples.map(point => point?.share ?? 0)) * 62);
      // Connect equal fractional heights within this band, with horizontal
      // tangents at the weekly samples and shoulders for the end labels.
      function strand(fraction: number) {
        const y = samples.map(p => p && ((p.top + p.share * fraction) * 250).toFixed(2));
        let d = "";
        for (let i = 0; i < samples.length; i++) {
          const point = samples[i];
          if (!point) continue;
          const previous = samples[i - 1];
          // Taper to recorded zeroes, but stop at a short shoulder beside
          // a gap so even a single isolated week has a visible band.
          if (previous && (previous.share || point.share)) {
            if (!previous.share) d += `M${(i - 1) * step} ${y[i - 1]}`;
            d += `C${(i - .55) * step} ${y[i - 1]} ${(i - .45) * step} ${y[i]} ${i * step} ${y[i]}`;
          } else if (point.share) {
            d += `M${i === 0 ? -400 : (i - .25) * step} ${y[i]}H${i * step}`;
          }
          if (point.share && !samples[i + 1]) d += `H${i === samples.length - 1 ? 1400 : (i + .25) * step}`;
        }
        return d;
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

// Pack labels in stack order, reserving space below each for the remaining
// labels. The plot is at least 12rem tall; 14% leaves room for the outline.
function points(layers: ReturnType<typeof bands>, i: number, labelAll: boolean, trace: Model | null) {
  const candidates = layers.flatMap(({ name, samples }) => {
    const point = samples[i];
    if (!point?.share) return [];
    const y = (point.top + point.share / 2) * 100;
    return [{ name, share: point.share, y }];
  });
  // Keep the trace and largest bands. Additional labels must fit their band.
  const priority = (point: typeof candidates[number]) => point.name === trace ? 1 : point.share;
  const visible = candidates.sort((a, b) => priority(b) - priority(a))
    .filter((point, index) => index < 4 || point.share >= .15).sort((a, b) => a.y - b.y);
  const traceY = Math.min(97, visible.find(point => point.name === trace)?.y ?? -Infinity);
  let next = 3;
  return visible.map(({ name, share, y }, index) => {
    const limit = 97 - (visible.length - index - 1) * 14;
    const labeled = labelAll || trace === name;
    // Hide crowded interior marks instead of moving them onto another band.
    if (!labeled && (y < next || Math.abs(y - traceY) < 11)) return null;
    const center = labelAll ? Math.min(limit, Math.max(next, y)) : labeled ? traceY : y;
    next = center + (labelAll ? 14 : 8);
    return <span key={name} className={styles.point} data-label={labeled} data-traced={!trace || name === trace}
      style={{ top: `${center}%`, color: marks[name].ink }}>
      <Mark name={name} />
      {labeled && <><span className={styles.pointName}>{marks[name].label}</span>
        <span className={styles.pointValue}>{percent(share)}</span></>}
    </span>;
  });
}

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
    aria-valuetext={active === null ? `All ${n} weeks` : series[active].range + (series[active].available ? "" : ", unavailable")}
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
        const distance = active === null ? Infinity : Math.abs(active - i);
        const showEnd = end && (n < 12 || distance > 2);
        return <div className={styles.tick} key={week.start} style={{ left: `${i * 100 / (n - 1)}%` }}
          data-active={here} data-edge={end} data-minor={!end && i % 3 !== 0}
          data-near={!here && distance <= 2} data-distance={active === null ? undefined : distance}>
          {points(layers, i, here || showEnd, trace)}
          <span className={styles.week}>{week.start}{n === 2 && i === 0 && " · prior"}</span>
        </div>;
      })}
    </div>
  </div>;
}

function WeeklyBars({ series, pinned, select }: {
  series: Summary[]; pinned: number | null; select: (i: number) => void;
}) {
  const hoursMax = Math.max(1, ...series.map(w => w.seconds ?? 0));
  const costMax = Math.max(1, ...series.map(w => w.apiMicros ?? 0));
  function bar(value: number | null, max: number) {
    return <span className={styles.meter}>
      {value !== null && <i style={{ width: `${100 * value / max}%` }} />}
    </span>;
  }
  return <div className={styles.weekly} role="group" aria-label="Weekly agent hours and API estimates">
    <div className={styles.line}>
      <h2>Weekly agent hours and API estimates</h2>
      <span>Separate scales · USD</span>
    </div>
    {series.map((week, i) => {
      const duration = week.seconds === null ? "—" : time(week.seconds);
      const price = usd(week.apiMicros);
      return <button key={week.start} type="button" aria-pressed={pinned === i}
        aria-label={`${week.range}: ${week.seconds === null ? "time unavailable" : duration}, ${
          week.apiMicros === null ? "estimate unavailable" : `${price} API estimate, ${week.pricedRuns} of ${week.completedRuns} runs priced`}`}
        onClick={() => select(i)}
        onKeyDown={event => {
          const last = series.length - 1;
          const keys: Record<string, number> = {
            ArrowLeft: i - 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowDown: i + 1, Home: 0, End: last,
          };
          if (!Object.hasOwn(keys, event.key)) return;
          event.preventDefault();
          const index = Math.max(0, Math.min(last, keys[event.key]));
          event.currentTarget.parentElement!.querySelectorAll("button")[index].focus();
          select(index);
        }}>
        <span>{week.start}</span>
        {bar(week.seconds, hoursMax)}<span>{duration}</span>
        {bar(week.apiMicros, costMax)}<span>{price}</span>
      </button>;
    })}
  </div>;
}

export function ModelStory({ current, series, initial, pinned, pin }: {
  current: Summary; series: Summary[]; initial: number | null; pinned: number | null; pin: (i: number | null) => void;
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
  const atFirst = initial !== null && pinned === 0;
  const atLast = initial !== null && pinned === series.length - 1;
  const resettable = pinned !== initial || model !== null;
  function reset() {
    inspect(null);
    pin(initial);
    select(null);
    highlight(null);
  }
  function step(direction: 1 | -1) {
    inspect(null);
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
          {/* Keep focus at a comparison boundary so Escape can still reset the week. */}
          {series.length > 1 && <button type="button" aria-label="Previous week" aria-disabled={atFirst}
            onClick={atFirst ? undefined : () => step(-1)}>←</button>}
          <button className={styles.reset} type="button" disabled={!resettable} onClick={reset}
            aria-label={resettable ? `Reset to ${current.range}` : label}>
            {label}{resettable && <span aria-hidden="true"> ×</span>}
          </button>
          {series.length > 1 && <button type="button" aria-label="Next week" aria-disabled={atLast}
            onClick={atLast ? undefined : () => step(1)}>→</button>}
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
      {[...detail.models].sort((a, b) => b.seconds - a.seconds).map(m => {
        const { name } = m;
        const mean = average(m.averageSeconds);
        return <button key={name} className={`${styles.columns} ${styles.row}`} type="button"
          aria-label={`Trace ${name}: ${percent(m.share)} of agent time, ${time(m.seconds)}, ${mean} per run, ${usd(m.apiMicros)} API estimate, ${m.pricedRuns} of ${m.runs} measured runs priced`}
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
          <span title={`${m.pricedRuns} of ${m.runs} measured runs priced`}>{usd(m.apiMicros)}{m.pricedRuns > 0 && m.pricedRuns < m.runs && "*"}</span>
        </button>;
      })}
      </>}
    </div>
    <div className={styles.notes}>
      <span>{!detail.reportedWeeks ? `No agent report for this ${detail.expectedWeeks === 1 ? "week" : "period"}.` : <>
        {!detail.available && "Agent time unavailable. "}
        Measured {detail.measuredRuns.toLocaleString("en-US")} of {detail.completedRuns.toLocaleString("en-US")} completed runs.
        {detail.reportedWeeks < detail.expectedWeeks && ` Reports for ${detail.reportedWeeks} of ${detail.expectedWeeks} weeks.`}
      </>}</span>
      <span>Timed work only. Parallel runs count separately.</span>
      <span>{detail.apiMicros === null ? "— API estimate unavailable" :
        `Priced ${detail.pricedRuns.toLocaleString("en-US")} of ${detail.completedRuns.toLocaleString("en-US")} completed runs.`}</span>
      {detail.models.some(m => m.pricedRuns > 0 && m.pricedRuns < m.runs) && <span>* Some measured runs lack pricing.</span>}
    </div>
    {series.some(week => week.reportedWeeks > 0) && <>
      <WeeklyBars series={series} pinned={pinned} select={i => { inspect(null); pin(i); }} />
      <p className={styles.note}>
        API estimates use recorded token usage at standard list prices (LiteLLM, 28 Dec 2026), not actual spend.
        They exclude unpriced runs, native helper usage, premium rates and tool fees. A dash means unavailable.
      </p>
    </>}
    {pinned !== null && pinned !== initial && <button type="button" className={styles.reset + " " + styles.scope} onClick={reset}>
      Showing {series[pinned].range} · Reset to {current.range} ×
    </button>}
  </section>;
}
