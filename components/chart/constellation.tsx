import { connections, type Star } from "@/lib/chart/layout";
import type { IndexEntry } from "@/components/log/archive";
import styles from "./observatory.module.css";

export function Constellation({ visible, target }: {
  visible: Star<IndexEntry>[];
  target: Star<IndexEntry>;
}) {
  return connections(visible).map(({ a, b }) => {
    const lit = a === target || b === target;
    const [from, to] = b === target ? [b, a] : [a, b];
    return (
      <g key={`${a.number}-${b.number}`} className={lit ? styles.lit : ""}>
        <path d={`M${from.x} ${from.y}L${to.x} ${to.y}`} pathLength="1" />
        {lit && <path key={target.number} className={styles.pulse}
          d={`M${from.x} ${from.y}L${to.x} ${to.y}`} pathLength="1" />}
      </g>
    );
  });
}
