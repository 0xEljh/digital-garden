import { useId, type CSSProperties } from "react";

type ScaleProps = {
  label: string;
  ticks: number[];
  step: number;
  value: number;
  change: (next: number) => void;
};

export function Scale({ label, ticks, step, value, change }: ScaleProps) {
  const id = useId();
  const min = ticks[0];
  const max = ticks[ticks.length - 1];
  const position = (n: number) => `${100 * (n - min) / (max - min)}%`;
  return (
    <div className="wr-range">
      <span>
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} aria-live="off">{step < 1 ? value.toFixed(2) : value}</output>
      </span>
      <input type="range" id={id} min={min} max={max} step={step} value={value}
        style={{ "--position": position(value) } as CSSProperties}
        onChange={event => change(event.currentTarget.valueAsNumber)} />
      <div className="wr-ticks" aria-hidden="true">
        {ticks.map(n => <span key={n} style={{ left: position(n) }}>{n}</span>)}
      </div>
    </div>
  );
}
