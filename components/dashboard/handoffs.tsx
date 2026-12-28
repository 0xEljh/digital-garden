import { useState } from "react";
import type { Model } from "@/lib/dashboard/agents";
import type { Summary } from "@/lib/dashboard/report";
import { Mark, marks, Name } from "./display";
import styles from "./recap.module.css";

type Usage = Summary["models"][number];
type Side = "delegated" | "executed";
type Route = { from?: Model; to?: Model };
const byCount = (summary: Summary, side: Side) => summary.models
  .filter(m => m.delegated || m.executed).sort((a, b) => b[side] - a[side]);
const tasks = (count: number) => `${count} ${count === 1 ? "task" : "tasks"}`;

function matches(route: Route, focus: Route) {
  return (!focus.from || route.from === focus.from) && (!focus.to || route.to === focus.to);
}

function Connections({ summary, pinned, focus, preview, choose }: {
  summary: Summary; pinned: Route | null; focus: Route | null;
  preview: (route: Route | null) => void; choose: (route: Route) => void;
}) {
  const from = byCount(summary, "delegated");
  const to = byCount(summary, "executed");
  const scale = 42 / Math.max(from[0].delegated, to[0].executed);
  // Each task has the same thickness at both ends. Sort each model's links
  // by the opposite bank so neighboring paths don't cross at the node.
  function center(rows: Usage[], opposite: Usage[], side: Side, name: Model, peer: Model, count: number) {
    const i = rows.findIndex(m => m.name === name);
    const before = opposite.slice(0, opposite.findIndex(m => m.name === peer)).map(m => m.name);
    const here = side === "delegated" ? "from" : "to";
    const there = here === "from" ? "to" : "from";
    const offset = summary.handoffs.filter(h => h[here] === name && before.includes(h[there]))
      .reduce((sum, h) => sum + h.count, 0);
    return 30 + i * 60 + (offset + (count - rows[i][side]) / 2) * scale;
  }
  return <svg className={styles.connections} viewBox={`0 0 400 ${60 * from.length}`} preserveAspectRatio="none"
    style={{ height: `calc(${from.length} * var(--bank-row))` }} role="group" aria-label="Confirmed pairs">
    {summary.handoffs.map((route, i) => {
      const a = center(from, to, "delegated", route.from, route.to, route.count);
      const b = center(to, from, "executed", route.to, route.from, route.count);
      const selected = focus && matches(route, focus);
      const d = `M0 ${a}C178 ${a} 222 ${b} 400 ${b}`;
      return <g key={i} opacity={focus ? selected ? 1 : .09 : .8} role="button" tabIndex={0}
        aria-pressed={pinned?.from === route.from && pinned.to === route.to}
        aria-label={`${marks[route.from].label} to ${marks[route.to].label}: ${tasks(route.count)}`}
        onFocus={e => { if (e.currentTarget.matches(":focus-visible")) preview(route); }}
        onBlur={() => preview(null)}
        onKeyDown={e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            choose(route);
          }
        }}
        onPointerEnter={e => { if (e.pointerType === "mouse") preview(route); }}
        onPointerLeave={() => preview(null)}
        onClick={() => choose(route)}>
        <defs>
          <linearGradient id={`flow-${i}`} gradientUnits="userSpaceOnUse" x1="0" x2="400">
            <stop stopColor={marks[route.from].ink} /><stop offset="1" stopColor={marks[route.to].ink} />
          </linearGradient>
        </defs>
        <path d={d} fill="none" stroke={`url(#flow-${i})`} strokeWidth={Math.max(1, route.count * scale)} />
        {selected && <path className={styles.current} d={d} fill="none" strokeWidth="1.5" pathLength="100" />}
        <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(9, route.count * scale)} />
      </g>;
    })}
  </svg>;
}

export function Handoffs({ summary }: { summary: Summary }) {
  const [pinned, pin] = useState<Route | null>(null);
  const [hovered, preview] = useState<Route | null>(null);
  const focus = hovered ?? pinned;
  const top = summary.handoffs[0];
  const routes = focus ? summary.handoffs.filter(h => matches(h, focus)) : summary.handoffs;
  const count = routes.reduce((sum, h) => sum + h.count, 0);
  function choose(route: Route) {
    pin(pinned?.from === route.from && pinned?.to === route.to ? null : route);
    preview(null);
  }
  function bank(side: Side) {
    const here = side === "delegated" ? "from" : "to";
    const there = here === "from" ? "to" : "from";
    return <div className={styles.bank} data-side={side}>
      {byCount(summary, side).map(m => {
        const locked = pinned?.[here] === m.name && !pinned[there];
        const peer = focus?.[there];
        const amount = routes.reduce((sum, h) => h[here] === m.name ? sum + h.count : sum, 0);
        const endpoint = { [here]: m.name };
        return <button type="button" key={m.name} aria-pressed={locked} data-active={focus?.[here] === m.name}
          data-muted={!amount && focus?.[here] !== m.name}
          aria-label={`${marks[m.name].label} ${side} ${amount}${peer ? ` ${side === "delegated" ? "to" : "for"} ${marks[peer].label}` : ""}`}
          onPointerEnter={e => { if (e.pointerType === "mouse") preview(endpoint); }}
          onPointerLeave={() => preview(null)}
          onFocus={e => { if (e.currentTarget.matches(":focus-visible")) preview(endpoint); }}
          onBlur={() => preview(null)}
          onClick={() => choose(endpoint)}>
          <span><Mark name={m.name} />{marks[m.name].label}</span>
          <span>{amount}</span>
          <i style={{ background: marks[m.name].ink }} />
        </button>;
      })}
    </div>;
  }
  return <section className={styles.chapter} onKeyDown={e => {
    if (e.key === "Escape") { pin(null); preview(null); }
  }}>
    <div className={styles.line}>
      <h2>cross-model handoffs</h2>
      <span>Overall: {summary.handoffCount} confirmed · {summary.unresolved} unresolved</span>
    </div>
    {top && <>
      <div className={`${styles.line} ${styles.bankHead}`}>
        <span>Delegated</span><span>→</span><span>Executed</span>
      </div>
      <div className={styles.map}>
        {bank("delegated")}
        <Connections {...{ summary, pinned, focus, preview, choose }} />
        {bank("executed")}
      </div>
      <div className={`${styles.line} ${styles.caption}`}>
        <p aria-live="polite">{!focus && <>Most frequent: <Name name={top.from} /> → <Name name={top.to} /> · {tasks(top.count)}</>}
          {focus && <>
            {hovered ? "Preview: " : "Selected: "}
            {focus.from && <Name name={focus.from} />}
            {focus.from && focus.to && " → "}
            {focus.to && <Name name={focus.to} />}
            {focus.from && focus.to ? " · " : focus.from ? " delegated " : " executed "}
            {tasks(count)}
          </>}
        </p>
        <button type="button" className={styles.reset} disabled={!pinned} onClick={() => pin(null)}>
          {pinned ? "All handoffs ×" : "Select a model or path"}
        </button>
      </div>
    </>}
    <p className={styles.note}>Both sides count the same confirmed tasks. Unresolved handoffs are excluded.</p>
  </section>;
}
