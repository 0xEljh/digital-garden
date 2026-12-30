import type { Model } from "@/lib/dashboard/agents";
import styles from "./recap.module.css";

const circle = "M8 1a7 7 0 1 1 0 14A7 7 0 1 1 8 1";
const star = "M8 0 10.5 5.5 16 8 10.5 10.5 8 16 5.5 10.5 0 8 5.5 5.5Z";
const triangle = "M8 0 16 15H0Z";
const diamond = "M8 0 16 8 8 16 0 8Z";
const square = "M2 2h12v12H2Z";
const mark = (label: string, ink: string, path: string) => ({ label, ink, path });

export const marks: Record<Model, ReturnType<typeof mark>> = {
  "Claude Opus 5.5": mark("Opus 5.5", "var(--opus)", circle),
  "Claude Opus 5.6": mark("Opus 5.6", "#69c7cc", circle),
  "Claude Sonnet 5.5": mark("Sonnet 5.5", "#7fa8d9", circle),
  "Claude Haiku 5.5": mark("Haiku 5.5", "#b8cf9a", circle),
  "Claude Fable 5.1": mark("Fable 5.1", "#d5a4bf", diamond),
  "Claude Fable 5.2": mark("Fable 5.2", "#d89a77", diamond),
  "GPT-6 Astra": mark("Astra 6", "#b2b4cf", star),
  "GPT-6.2 Astra": mark("Astra 6.2", "#e5c07b", star),
  "GPT-6.3 Astra": mark("Astra 6.3", "var(--astra)", star),
  "Gemini 4 Neon": mark("Neon", "var(--neon)", square),
  "GPT-6 Sol": mark("Sol 6", "#a1bcb3", triangle),
  "GPT-6.1 Sol": mark("Sol 6.1", "var(--sol)", triangle),
  "GPT-6.2 Sol": mark("Sol 6.2", "#8cb4ea", triangle),
  "GPT-6 Luna": mark("Luna", "#d38baf", circle),
  "DeepSeek V4.1 Flash": mark("DS 4.1 F", "#83c5ad", square),
  "Muse Spark 1.3 Contributor": mark("Spark", "#c5b7df", diamond),
  "Kimi K3": mark("Kimi K3", "#a8c779", diamond),
  "Kimi K3.1 Pro": mark("Kimi K3.1", "#8fb39a", diamond),
  "Hy4": mark("Hy4", "#c9a0a0", square),
  "GLM 5.3": mark("GLM 5.3", "#b19cde", square),
  "GLM 5.3 Flash": mark("GLM 5.3 F", "#90c2d4", square),
  "GLM 5.4": mark("GLM 5.4", "#cfae86", square),
};

export function time(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (seconds > 0 && !minutes) return "<1m";
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

export function Duration({ seconds, weeks }: { seconds: number | null; weeks: number }) {
  return <span className={styles.duration}>
    {seconds === null ? "—" : time(seconds)}
    {seconds !== null && weeks > 1 && <small>{time(seconds / weeks)}/week</small>}
  </span>;
}

export const average = (seconds: number | null) => seconds === null
  ? "—" : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
export const usd = (micros: number | null) => micros === null ? "—" : `$${(Math.round(micros / 10000) / 100).toFixed(2)}`;
export function percent(fraction: number) {
  if (!fraction) return "0%";
  if (fraction === 1) return "100%";
  if (fraction < .0005) return "<0.1%";
  if (fraction >= .9995) return ">99.9%";
  return `${(fraction * 100).toFixed(1)}%`;
}

export function Mark({ name }: { name: Model }) {
  return <svg className={styles.mark} aria-hidden="true" viewBox="0 0 16 16">
    <path d={marks[name].path} fill={marks[name].ink} />
  </svg>;
}

export function Name({ name }: { name: Model }) {
  return <em style={{ color: marks[name].ink }}>{marks[name].label}</em>;
}
