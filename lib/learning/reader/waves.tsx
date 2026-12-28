import { useState } from "react";
import type { Figure } from "../compile";
import { Scale } from "./scale";

type WaveData = Extract<Figure, { kind: "waves" }>;

// Frequencies that differ by whole turns between samples give identical
// readings. Cosine is even, so the lowest absolute frequency also fits.
function slowest(frequency: number, samples: number) {
  return Math.abs(frequency - samples * Math.round(frequency / samples));
}

function height(frequency: number, t: number) {
  return 90 - 76 * Math.cos(2 * Math.PI * frequency * t);
}

function curve(frequency: number) {
  return Array.from({ length: 351 }, (_, i) =>
    `${i ? "L" : "M"}${2 * i} ${height(frequency, i / 350).toFixed(2)}`
  ).join("");
}

export function WaveSketch({ frequency, samples }: WaveData) {
  return (
    <svg className="wr-sketch" viewBox="-15 -55 730 290" aria-hidden="true" fill="none">
      <path d={curve(frequency)} stroke="currentColor" strokeWidth="8" />
      <path d={curve(slowest(frequency, samples))} stroke="var(--warm)" strokeWidth="9" />
      {Array.from({ length: samples }, (_, i) =>
        <circle key={i} cx={700 * i / samples} cy={height(frequency, i / samples)} r="13" fill="var(--text)" />
      )}
    </svg>
  );
}

export function Waves({ frequency, samples: initial }: WaveData) {
  const [samples, setSamples] = useState(initial);
  const [original, showOriginal] = useState(true);
  const [fit, showFit] = useState(true);
  const low = slowest(frequency, samples);
  return (
    <figure className="wr-figure wr-wave">
      <div className="wr-traces" role="group" aria-label="Visible curves">
        <button type="button" aria-pressed={original} onClick={() => showOriginal(!original)}>
          Original <strong>{frequency} Hz</strong>
        </button>
        <button type="button" aria-pressed={fit} onClick={() => showFit(!fit)}>
          Slowest fit <strong>{low} Hz</strong>
        </button>
      </div>
      <svg className="wr-plot" role="img"
        aria-label={`${samples} evenly spaced samples in one second. Original: ${frequency} Hz. Slowest fit: ${low} Hz.`}>
        <svg viewBox="0 0 700 180" preserveAspectRatio="none">
          <path d="M0 14H700M0 166H700M175 0V180M350 0V180M525 0V180" strokeDasharray="2 5" />
          <path d="M0 90H700" />
          {original && <path d={curve(frequency)} stroke="var(--bright)" strokeWidth="2" />}
          {fit && <path d={curve(low)} stroke="var(--warm)" strokeWidth="2.5" strokeDasharray="6 4" />}
        </svg>
        {Array.from({ length: samples }, (_, i) => (
          <circle key={i} cx={`${100 * i / samples}%`} cy={`${100 * height(frequency, i / samples) / 180}%`}
            r="5" fill="var(--text)" stroke="var(--page)" strokeWidth="2" />
        ))}
      </svg>
      <div className="wr-time" aria-hidden="true"><span>0 s</span><span>0.5 s</span><span>1 s</span></div>
      <Scale label="Samples per second" ticks={[2, 6, 12, 18, 24]} step={1} value={samples} change={setSamples} />
      <figcaption aria-live="polite" aria-atomic="true">
        {low === 0
          ? <>Every sample lands on a crest. The wave looks <strong>perfectly still</strong>.</>
          : samples === 2 * frequency
            ? <>Exactly two samples per cycle. Here they alternate between <strong>crest and trough</strong>.</>
            : low === frequency
              ? <>More than two samples per cycle. <strong>{frequency} Hz</strong> is now the slowest wave that fits.</>
              : <>The dots fit <strong>both {frequency} Hz and {low} Hz</strong>. Only the path between them changes.</>}
      </figcaption>
    </figure>
  );
}
