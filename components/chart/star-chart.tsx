import Link from "next/link";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { useAmbientMotion } from "@/components/animations/use-ambient-motion";
import { useAnalytics } from "@/components/common/analytics-provider";
import { displayDate, isNote, postHref, remember, useDeparture } from "@/components/log/archive";
import type { Star } from "@/lib/chart/layout";
import { Constellation } from "./constellation";
import styles from "./observatory.module.css";

const point = ({ x, y }: Star) => ({ left: `${x / 4.8}%`, top: `${y / 4.8}%` });

// A deterministic band of stardust. Batch the pinpoints into three ink passes.
function stardust() {
  let seed = 23;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const ink = ["", "", ""];
  for (let i = 0; i < 1150; i++) {
    const x = Math.round(random() * 480);
    const y = Math.round(i < 600 ? random() * 480
      : 396 - x * .66 + (random() + random() + random() - 1.5) * 84);
    if (Math.hypot(x - 240, y - 240) < 210) {
      const level = Math.floor(random() ** 4 * 3);
      ink[level] += `M${x} ${y}h.1`;
    }
  }
  return ink;
}
const dust = stardust();

const dial = (
  <g className={styles.dial} fill="none" stroke="currentColor">
    <circle cx="240" cy="240" r="215" fill="var(--obs-sky)" />
    <circle cx="240" cy="240" r="234" strokeOpacity=".45" />
    {Array.from({ length: 180 }, (_, i) => (
      <path key={i} d={`M240 11v${i % 15 === 0 ? 13 : i % 5 === 0 ? 9 : 4}`}
        strokeWidth={i % 15 === 0 ? 2 : 1} transform={`rotate(${i * 2} 240 240)`} />
    ))}
    <g strokeOpacity=".48">
      {[70, 140].map(r => <circle key={r} cx="240" cy="240" r={r} strokeDasharray="2 5" />)}
      {[0, 30, 60, 90, 120, 150].map(angle => (
        <path key={angle} d="M240 25v430" transform={`rotate(${angle} 240 240)`} />
      ))}
      <ellipse cx="240" cy="240" rx="215" ry="83" transform="rotate(-34 240 240)" />
    </g>
    {dust.map((d, i) => (
      <path key={i} d={d} className={i === 2 ? styles.dust : undefined}
        stroke="var(--chakra-colors-text-body)" strokeLinecap="round"
        strokeWidth={1 + i * .7} strokeOpacity={.27 + i * .18} />
    ))}
    <path d="M234 240h12m-6-6v12M299 71h8m-4-4v8M408 200h8m-4-4v8M73 179h8m-4-4v8M209 312h8m-4-4v8M333 367h8m-4-4v8"
      stroke="var(--chakra-colors-accent-emphasized)" />
    {[0, 90, 180, 270].map(angle => (
      <path key={angle} d="M240 1l5 8-5 8-5-8z" transform={`rotate(${angle} 240 240)`}
        stroke="var(--chakra-colors-accent-emphasized)" fill="var(--chakra-colors-surface-page)" />
    ))}
  </g>
);

function StarMark({ star }: { star: Star }) {
  return (
    <svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32">
      {isNote(star.post) ? (
        <path d="M16 6 26 16 16 26 6 16ZM16 13l3 3-3 3-3-3Z"
          stroke="currentColor" strokeWidth="2" fill="var(--obs-sky)" />
      ) : (
        <path fill="currentColor" d="M16 0l3 11 4-2-2 4 11 3-11 3 2 4-4-2-3 11-3-11-4 2 2-4-11-3 11-3-2-4 4 2Z" />
      )}
    </svg>
  );
}

interface FinderProps {
  visible: Star[];
  target: Star;
  aim: (star: Star) => void;
  open: (star: Star, keyboard: boolean) => void;
  topic: string;
}

function Finder({ visible, target, aim, open, topic }: FinderProps) {
  const field = useRef<HTMLDivElement>(null);
  const anchors = useRef(new Map<Star, HTMLAnchorElement>());
  const press = useRef({ x: 0, y: 0, preview: false });

  function track(event: PointerEvent<HTMLAnchorElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const start = press.current;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) start.preview = true;
    const box = field.current!.getBoundingClientRect();
    const x = 480 * (event.clientX - box.left) / box.width;
    const y = 480 * (event.clientY - box.top) / box.height;
    const distance = (s: Star) => Math.hypot(s.x - x, s.y - y);
    const next = visible.reduce((near, star) => distance(star) < distance(near) ? star : near);
    aim(next);
  }

  function steer(event: KeyboardEvent<HTMLAnchorElement>, star: Star) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === " ") {
      event.preventDefault();
      event.currentTarget.click();
      return;
    }
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const [dx, dy] = direction;
    // Penalise shallow angles so a star almost directly beside us doesn't win "up".
    const score = (s: Star) => {
      const x = s.x - star.x, y = s.y - star.y;
      const forward = x * dx + y * dy;
      const sideways = x * dy - y * dx;
      return forward <= 0 ? Infinity : Math.hypot(x, y) + sideways ** 2 / forward;
    };
    const next = visible.reduce((best, s) => score(s) < score(best) ? s : best, star);
    anchors.current.get(next)?.focus();
  }

  return (
    <div ref={field} className={styles.finder} role="group" aria-label="Star chart. Use arrow keys to aim, Enter to read.">
      <svg className={styles.plate} aria-hidden="true" viewBox="0 0 480 480">
        {dial}
        <g className={styles.links}><Constellation visible={visible} target={target} /></g>
        <g className={styles.leaders}>
          {visible.map(star => {
            const end = star.x < 240 ? 0 : 480;
            const height = (star.index % 3) * 160 + 80;
            const elbow = star.x + Math.sign(end - star.x) * Math.abs(star.y - height);
            return (
              <path key={star.number} className={star === target ? styles.lit : ""}
                d={`M${star.x} ${star.y}L${elbow} ${height}H${end}`} />
            );
          })}
        </g>
      </svg>
      <div className={styles.sights} aria-hidden="true"><span style={point(target)} /></div>
      <span className={styles.cursor} style={point(target)} aria-hidden="true">
        <svg key={target.number} viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 17V6h11m22 0h11v11m0 22v11H39m-22 0H6V39" />
          <path d="M28 1v7m27 20h-7M28 55v-7M1 28h7" />
        </svg>
      </span>
      {visible.map(star => (
        <Link key={star.number} className={styles.star} style={point(star)} id={`star-${star.post.slug}`}
          href={postHref(star.post.slug, "observatory", topic)} draggable={false} prefetch={false}
          ref={el => { if (el) anchors.current.set(star, el); else anchors.current.delete(star); }}
          aria-label={star.post.title} aria-current={star === target ? "true" : undefined}
          tabIndex={star === target ? 0 : -1}
          onFocus={() => aim(star)}
          onPointerEnter={event => { if (event.pointerType === "mouse") aim(star); }}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            // A tap has no preceding hover. Use it to aim; tapping the sighted star reads.
            press.current = {
              x: event.clientX, y: event.clientY, preview: event.pointerType !== "mouse" && star !== target,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
            aim(star);
          }}
          onPointerMove={track}
          onPointerUp={event => {
            if (event.pointerType === "mouse") anchors.current.get(target)?.focus({ preventScroll: true });
          }}
          onClick={event => {
            if (event.detail && press.current.preview) event.preventDefault();
            else open(star, event.detail === 0);
          }}
          onKeyDown={event => steer(event, star)}>
          <StarMark star={star} />
          <span aria-hidden="true">{star.number}</span>
        </Link>
      ))}
    </div>
  );
}

function Telescope({ target }: { target: Star }) {
  return (
    <svg className={styles.scope} viewBox="0 0 64 64" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M32 32 16 60m16-28 16 28M32 32v26M23 48h18M9 60h46" />
      <g style={{ transform: `rotate(${(target.x - 240) / 3}deg)` }}>
        <path d="M28 31V4h8v27l-1 3v8h-6v-8z" fill="var(--chakra-colors-surface-panel)" />
        <path d="M26 3h12v6H26zM27 20h10v6H27zM27 40h10v4H27z" fill="var(--chakra-colors-surface-page)" />
        <path d="M26 3h12" stroke="var(--chakra-colors-spike)" strokeWidth="3" />
      </g>
      <circle cx="32" cy="32" r="4" fill="var(--chakra-colors-surface-page)" />
    </svg>
  );
}

export function StarChart({ visible, topic }: { visible: Star[]; topic: string }) {
  const posthog = useAnalytics();
  const { ref, active } = useAmbientMotion<HTMLDivElement>({ threshold: 0.1 });
  const mark = useDeparture("star");
  const [slug, select] = useState(mark?.slug);
  const target = visible.find(s => s.post.slug === slug) ?? visible[0];
  const aim = (star: Star) => select(star.post.slug);

  function open({ post }: Star, keyboard: boolean) {
    remember(post.slug, keyboard);
    posthog?.capture("chart_node_click", { slug: post.slug, state: post.stage });
    posthog?.capture("post_click", { post_slug: post.slug, location: "chart" });
  }

  return (
      <div className={styles.field} data-filtered={!!topic || visible.length < 6} ref={ref}
        data-motion-id="chart.ambient" data-motion-state={active ? "active" : "static"}>
        <Finder visible={visible} target={target} aim={aim} open={open} topic={topic} />
        {visible.length > 1 && (
          <div className={styles.reading} aria-live="polite" aria-atomic="true">
            <Telescope target={target} />
            <span className={styles.hint} aria-hidden="true">
              <span>Click to read · Drag to preview</span>
              <span>Tap to aim · Tap again to read</span>
              <span>Arrow keys to aim · Enter to read</span>
            </span>
            {/* Stack the readings so a longer excerpt never moves a link under a finger. */}
            {visible.map(star => (
              <div key={star.number} aria-hidden={star !== target}>
                <Link href={postHref(star.post.slug, "observatory", topic)} prefetch={false}
                  onClick={event => open(star, event.detail === 0)}>
                  <span aria-hidden="true">{star.number}</span> {star.post.title}{"\u00a0→"}
                </Link>
                <p>{star.post.excerpt}</p>
              </div>
            ))}
          </div>
        )}
        <div className={styles.labels}>
          {visible.map(star => (
            <Link key={star.number} className={styles.title}
              href={postHref(star.post.slug, "observatory", topic)} prefetch={false}
              data-side={star.x < 240 ? "left" : "right"} data-target={star === target}
              style={{ "--row": 1 + star.index % 3 } as CSSProperties}
              onFocus={() => aim(star)}
              onPointerDown={() => aim(star)}
              onPointerEnter={event => { if (event.pointerType === "mouse") aim(star); }}
              onClick={event => open(star, event.detail === 0)}>
              <span aria-hidden="true" className={styles.number}>{star.number}</span>
              <span className={styles.name}>{star.post.title}</span>
              <span className={styles.meta}>
                <time dateTime={star.post.date}>{displayDate(star.post.date)}</time>
                <span>{isNote(star.post) ? "note" : `deep dive · ${star.post.readTime} min`}</span>
              </span>
            </Link>
          ))}
          {visible.length === 1 && <p>{target.post.excerpt}</p>}
        </div>
      </div>
  );
}
