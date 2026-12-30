import { memo, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { models as stack, type Model } from "@/lib/dashboard/agents";
import type { Summary } from "@/lib/dashboard/report";
import { average, Duration, Mark, marks, percent, time, usd } from "./display";
import styles from "./recap.module.css";

const visibleModels = 8;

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

const axisNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 3 });

function UsageLine({ values, index, dollars = false }: {
  values: (number | null)[]; index: number; dollars?: boolean;
}) {
  const peak = Math.max(.01, ...values.map(v => v ?? 0));
  const unit = 10 ** Math.floor(Math.log10(peak));
  const step = peak <= 2 * unit ? unit / 5 : unit;
  const ceiling = Math.ceil(peak / step) * step;
  const y = (value: number) => `${100 - value / ceiling * 100}%`;
  const x = (i: number) => values.length === 1 ? "50%" : `${i * 100 / (values.length - 1)}%`;
  return <svg className={styles.usageLine} aria-hidden="true">
    {[ceiling, ceiling / 2, 0].map(tick => {
      const label = axisNumber.format(tick);
      return <g key={tick}>
        <text x="-12" y={y(tick)} textAnchor="end" dominantBaseline="middle">{dollars ? `$${label}` : `${label}h`}</text>
        <line x1="0" x2="100%" y1={y(tick)} y2={y(tick)} stroke="var(--edge)" />
      </g>;
    })}
    <line x1={x(index)} x2={x(index)} y1="0" y2="100%" stroke="var(--rule)" />
    {values.map((value, i) => {
      const prior = values[i - 1];
      return value !== null && prior != null && <line key={i} x1={x(i - 1)} y1={y(prior)}
        x2={x(i)} y2={y(value)} stroke="currentColor" strokeWidth="2" />;
    })}
    {values.map((value, i) => value !== null && <circle key={i} cx={x(i)} cy={y(value)}
      r={index === i ? 5 : 3} fill={index === i ? "currentColor" : "var(--page)"} stroke="currentColor" strokeWidth="2" />)}
  </svg>;
}

function WeeklyUsage({ series, active, pinned, inspect, select }: {
  series: Summary[]; active: number | null; pinned: number | null;
  inspect: (i: number | null) => void; select: (i: number) => void;
}) {
  const last = series.length - 1;
  const index = active ?? last;
  const shown = series[index];
  function choose(i: number) {
    inspect(null);
    select(i);
  }
  return <div className={styles.weekly} role="group" aria-label="Weekly agent hours and API estimates">
    <div className={styles.line}>
      <h2 className={styles.usageHeading}>Weekly usage</h2>
      <span>{shown.range}</span>
    </div>
    <div className={styles.usagePlot}>
      <div className={styles.hours}>
        <span>Agent hours <strong>{shown.seconds === null ? "Unavailable" : time(shown.seconds)}</strong></span>
        <UsageLine values={series.map(w => w.seconds === null ? null : w.seconds / 3600)} index={index} />
      </div>
      <div className={styles.cost}>
        <span>API estimate (USD) <strong>{shown.apiMicros === null ? "Unavailable" : usd(shown.apiMicros)}</strong></span>
        <UsageLine values={series.map(w => w.apiMicros === null ? null : w.apiMicros / 1e6)} index={index} dollars />
      </div>
      <div className={styles.weekTargets} data-weeks={series.length} onPointerLeave={() => inspect(null)}>
        {series.map((week, i) => <button key={week.start} type="button" aria-pressed={pinned === i}
          data-active={index === i} data-near={Math.abs(index - i) < 4}
          aria-label={`${week.range}: ${week.seconds === null ? "time unavailable" : time(week.seconds)}, ${
            week.apiMicros === null ? "estimate unavailable" : `${usd(week.apiMicros)} API estimate, ${week.pricedRuns} of ${week.completedRuns} runs priced`}`}
          onPointerMove={e => { if (e.pointerType === "mouse") inspect(i); }}
          onFocus={e => { if (e.currentTarget.matches(":focus-visible")) inspect(i); }}
          onBlur={() => inspect(null)}
          onClick={() => choose(i)}
          onKeyDown={event => {
            const keys: Record<string, number> = {
              ArrowLeft: i - 1, ArrowUp: i - 1, ArrowRight: i + 1, ArrowDown: i + 1, Home: 0, End: last,
            };
            if (!Object.hasOwn(keys, event.key)) return;
            event.preventDefault();
            const next = Math.max(0, Math.min(last, keys[event.key]));
            event.currentTarget.parentElement!.querySelectorAll("button")[next].focus();
            choose(next);
          }}>
          <span>{week.start}</span>
        </button>)}
      </div>
    </div>
  </div>;
}

export function ModelStory({ current, series, initial, pinned, pin }: {
  current: Summary; series: Summary[]; initial: number | null; pinned: number | null; pin: (i: number | null) => void;
}) {
  const [preview, inspect] = useState<number | null>(null);
  // Preview usage locally: changing the model table on hover can move the plot.
  const [usagePreview, inspectUsage] = useState<number | null>(null);
  const [model, select] = useState<Model | null>(null);
  const [hovered, highlight] = useState<Model | null>(null);
  const [showAll, expand] = useState(false);
  const active = preview ?? pinned;
  const detail = active === null ? current : series[active];
  const ranked = [...detail.models].sort((a, b) => b.seconds - a.seconds);
  // Keep the selected trace visible when its rank changes between weeks.
  const belowFold = ranked.findIndex(m => m.name === model) >= visibleModels;
  const expanded = showAll || belowFold;
  // Include recorded idle weeks, but not missing reports or weeks with no usable timings.
  const weeks = detail.expectedWeeks === 1 ? 1 : series.filter(week => week.seconds !== null).length;
  const weeklyLabel = (seconds: number) => weeks > 1 ? `${time(seconds / weeks)} per week, ` : "";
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
  // A tap can select a different week without moving the mouse off the usage plot.
  return <section className={styles.story} onPointerDownCapture={e => {
    if (e.pointerType !== "mouse") inspectUsage(null);
  }} onKeyDown={e => {
    inspectUsage(null);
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
        <span><small>Agent time</small><Duration seconds={detail.seconds} weeks={weeks} /></span>
        <span><small>Avg / run</small>{average(detail.averageSeconds)}</span>
        <span><small>API estimate</small>{usd(detail.apiMicros)}</span>
      </div>
      <span className={styles.hidden} role="status">
        {label}: {detail.seconds !== null ? `${time(detail.seconds)} of agent work, ${weeklyLabel(detail.seconds)}${average(detail.averageSeconds)} per run, ${usd(detail.apiMicros)} API estimate.` : "Agent time unavailable."}
      </span>
      {detail.available && current.models.length > 0 && <>
      <div className={`${styles.columns} ${styles.key}`} aria-hidden="true">
        <span>Model</span><span>Share</span><span>Time</span><span>API est.</span>
      </div>
      {ranked.slice(0, expanded ? undefined : visibleModels).map(m => {
        const { name } = m;
        const mean = average(m.averageSeconds);
        return <button key={name} className={`${styles.columns} ${styles.row}`} type="button"
          aria-label={`Trace ${name}: ${percent(m.share)} of agent time, ${time(m.seconds)}, ${weeklyLabel(m.seconds)}${mean} per run, ${usd(m.apiMicros)} API estimate, ${m.pricedRuns} of ${m.runs} measured runs priced`}
          aria-pressed={name === model} data-highlight={trace === name}
          onPointerEnter={e => { if (e.pointerType === "mouse") highlight(name); }}
          onPointerLeave={() => highlight(null)}
          onFocus={e => { if (e.currentTarget.matches(":focus-visible")) highlight(name); }}
          onBlur={() => highlight(null)}
          onClick={() => { select(model === name ? null : name); highlight(null); }}>
          <span className={styles.id}><Mark name={name} /><span className={styles.long}>{name}</span>
            <span className={styles.short} title={name}>{marks[name].label}</span>
            <span className={styles.meter}><i style={{ width: `${m.share * 100}%`, background: marks[name].ink }} /></span>
          </span>
          <span>{percent(m.share)}</span><Duration seconds={m.seconds} weeks={weeks} />
          <span className={styles.avg}>{mean}</span>
          <span title={`${m.pricedRuns} of ${m.runs} measured runs priced`}>{usd(m.apiMicros)}{m.pricedRuns > 0 && m.pricedRuns < m.runs && "*"}</span>
        </button>;
      })}
      {ranked.length > visibleModels && <button type="button" className={styles.reset}
        aria-expanded={expanded} onClick={() => {
          if (belowFold) select(null);
          expand(!expanded);
        }}>
        {expanded ? "Show less" : `Show more (${ranked.length - visibleModels})`}
      </button>}
      </>}
    </div>
    {!detail.reportedWeeks ? <p className={styles.note}>No agent report for this {detail.expectedWeeks === 1 ? "week" : "period"}.</p> :
      <div className={styles.notes}>
        <span>Subagents count as runs</span>
        {detail.reportedWeeks < detail.expectedWeeks && <span>{detail.reportedWeeks} of {detail.expectedWeeks} weeks reported</span>}
        {!detail.available ? <span>Agent time unavailable</span> :
          detail.measuredRuns < detail.completedRuns && <span>{detail.measuredRuns} of {detail.completedRuns} runs timed</span>}
        {detail.apiMicros === null ? <span>API estimate unavailable</span> :
          detail.pricedRuns < detail.measuredRuns && <span>
            {detail.models.some(m => m.pricedRuns > 0 && m.pricedRuns < m.runs) && "* "}
            {detail.pricedRuns} of {detail.measuredRuns} timed runs priced
          </span>}
      </div>}
    {series.some(week => week.reportedWeeks > 0) &&
      <WeeklyUsage {...{ series, pinned }} active={usagePreview ?? active} inspect={inspectUsage}
        select={i => { inspect(null); pin(i); }} />}
    {pinned !== null && pinned !== initial && <button type="button" className={styles.reset + " " + styles.scope} onClick={reset}>
      Showing {series[pinned].range} · Reset to {current.range} ×
    </button>}
  </section>;
}
