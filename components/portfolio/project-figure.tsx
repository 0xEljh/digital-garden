import { useId, useState } from "react";
import { DynamicPrecomputedAsciiIcon } from "@/components/common/precomputed-ascii-icon";
import asciiAssets from "@/lib/generated/ascii-assets.json";
import type { Readings } from "@/lib/project-readings";
import styles from "./project.module.css";

const icons: Record<string, { effectiveWidth: number; ascii: string; highlight?: unknown }> =
  asciiAssets.portfolioIcons;
const inks = ["var(--accent)", "var(--warm)", "var(--text)"];

function ProjectArt({ icon, selected }: { icon: string; selected: number }) {
  const asset = icons[icon];
  if (!asset) return null;

  // The generator samples 0.4 rows per column; Aeion Mono advances 0.6em.
  // Reserve the inked rows during the reveal, cropping blank margins only.
  const { effectiveWidth: columns, ascii } = asset;
  const rows = ascii.trim().split("\n").length;
  const firstRow = ascii.split("\n").findIndex(line => line.trim());
  const ink = inks[selected % inks.length];

  return (
    <div className={styles.art} style={{ aspectRatio: `${columns} / ${rows * 2.5}` }}>
      <DynamicPrecomputedAsciiIcon
        iconName={icon}
        scrambleAnimationDuration={1.6}
        highlighted
        highlightColor={ink}
        color={asset.highlight ? (selected === 2 ? "accent" : "text.body") : ink}
        sweep={false}
        position="absolute"
        top={`${-firstRow * 100 / rows}%`}
        p={0}
        overflow="visible"
        fontWeight={74}
        fontSize={`${100 / (columns * 0.6)}cqi`}
        lineHeight={1.5}
      />
    </div>
  );
}

export function ProjectFigure({ icon, readings }: { icon: string; readings: Readings | null }) {
  const group = useId();
  const [selected, setSelected] = useState(0);
  const choice = readings?.choices[selected];

  return (
    <>
      <figure>
        <ProjectArt icon={icon} selected={selected} />
        {choice && (
          <figcaption>
            <p role="status">
              <span className={styles.value}>{choice[1]}</span> {choice[2]}
            </p>
          </figcaption>
        )}
      </figure>
      {readings && (
        <fieldset>
          <legend>{readings.legend}</legend>
          {readings.choices.map(([label], index) => (
            <label key={label}>
              <input
                type="radio"
                name={group}
                checked={selected === index}
                onChange={() => setSelected(index)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}
