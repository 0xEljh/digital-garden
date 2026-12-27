import type { Model } from "@/lib/dashboard/agents";
import styles from "./recap.module.css";

export const marks: Record<Model, { label: string; ink: string; path: string }> = {
  "Claude Opus 5.5": { label: "Opus", ink: "var(--opus)", path: "M8 1a7 7 0 1 1 0 14A7 7 0 1 1 8 1" },
  "GPT-6.3 Astra": { label: "Astra", ink: "var(--astra)", path: "M8 0 10.5 5.5 16 8 10.5 10.5 8 16 5.5 10.5 0 8 5.5 5.5Z" },
  "Gemini 4 Neon": { label: "Neon", ink: "var(--neon)", path: "M2 2h12v12H2Z" },
  "GPT-6.1 Sol": { label: "Sol", ink: "var(--sol)", path: "M8 0 16 15H0Z" },
};

export function time(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (seconds > 0 && !minutes) return "<1m";
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

export const average = (seconds: number | null) => seconds === null
  ? "—" : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
export const usd = (micros: number | null) => micros === null ? "—" : `$${(Math.round(micros / 10000) / 100).toFixed(2)}`;
export const percent = (fraction: number) => fraction ? `${(fraction * 100).toFixed(1)}%` : "0%";

export function Mark({ name }: { name: Model }) {
  return <svg className={styles.mark} aria-hidden="true" viewBox="0 0 16 16">
    <path d={marks[name].path} fill={marks[name].ink} />
  </svg>;
}

export function Name({ name }: { name: Model }) {
  return <em style={{ color: marks[name].ink }}>{marks[name].label}</em>;
}
