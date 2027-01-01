import type { Figure } from "../compile";
import { WaveSketch } from "./waves";

// Small diagrams echo the figures in the entries. The links carry the full text.
export function Sketch({ figure }: { figure?: Figure }) {
  if (figure?.kind === "waves") return <WaveSketch {...figure} />;
  const bars = (values: number[], offset: number, filled: boolean) =>
    values.map((v, i) => <rect key={i} x={offset + i * 12} y={54 - v} width="7" height={v}
      fill={filled ? "currentColor" : "none"} fillOpacity=".55" />);
  return (
    <svg className="wr-sketch" viewBox="0 0 128 68" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      {!figure ? (
        <>
          <path d="M14 7h100v54H14zM14 18h100" />
          <path d="M24 29h30M24 37h24M24 45h28" opacity=".5" />
          <path d="M64 47c8-22 14-22 21-9s12 5 19-12" stroke="var(--warm)" />
          <path d="M64 54h40" opacity=".5" />
          <circle cx="85" cy="54" r="3" fill="currentColor" />
        </>
      ) : figure.kind === "softmax" ? (
        <>
          <path d="M4 55H52 M76 55H124" opacity=".5" />
          {bars([8, 18, 28], 12, false)}
          {bars([24, 34, 44], 84, true)}
          <path d="M53 34h20m-5-5 5 5-5 5" stroke="var(--warm)" />
          <path d="M84 46h7m5-10h7m5-10h7" stroke="var(--page)" />
        </>
      ) : figure.kind === "temperature" ? (
        <>
          <path d="M6 55H122" opacity=".5" />
          {bars([43, 14, 5], 12, true)}
          {bars([28, 20, 14], 84, false)}
          <path d="M53 34h20m-5-5 5 5-5 5" stroke="var(--warm)" />
        </>
      ) : figure.kind === "checkpoints" ? (
        <>
          <path d="M9 41H119" strokeDasharray="2 2" />
          {[10, 28, 46, 64, 82, 100, 118].map((x, i) => (
            <circle key={x} cx={x} cy="41" r={i % 3 ? 4 : 6}
              fill={i % 3 ? "var(--page)" : "currentColor"} />
          ))}
          <path d="M10 29c9-23 44-23 54 0m-8-2 8 2 1-8M64 29c9-23 44-23 54 0m-8-2 8 2 1-8" stroke="var(--warm)" />
        </>
      ) : (
        <>
          {[0, 1, 2].map(i => (
            <g key={i} transform={`translate(${6 + i * 41} 11)`}>
              <rect width="33" height="19" />
              <path d="M11 0v19M22 0v19" />
              <rect y="27" width="33" height="19" strokeDasharray={i === 2 ? "3 3" : ""} opacity={i === 2 ? ".5" : "1"} />
              {i < 2 && <path d="M11 27v19M22 27v19" />}
              <path d="M3 3h5v13H3zM14 3h5v13h-5z" fill="currentColor" stroke="none" />
              {i < 2 && <path d="M3 30h5v13H3zM14 30h5v13h-5zM25 30h5v13h-5z" fill="var(--warm)" stroke="none" />}
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
