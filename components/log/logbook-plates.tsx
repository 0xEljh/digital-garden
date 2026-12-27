import styles from "./logbook.module.css";

// One little engraving for each entry. Draw on a 36 × 36 grid so the same
// object can be used in the margin, in the landscape and in the reader.
function Kettle() {
  return (
    <>
      <path fill="var(--lb-shadow)" d="M9 21V8h2V5h3V3h11v2h3v3h2v13z" />
      <path fill="var(--lb-paper)" d="M12 16V9h2V7h11v2h2v7z" />
      <path fill="var(--lb-blue)" d="M10 19V8h2V6h2V4h11v2h2v2h2v11h-2V9h-2V7H14v2h-2v10z" />
      <path fill="var(--chakra-colors-spike)" d="M14 3h11v4H14zM17 11h5v3h-5z" />
      <path fill="var(--lb-glint)" d="M14 3h10v1H14zM17 11h4v1h-4z" />
      <path fill="var(--lb-shadow)" d="M1 16h6v2h2v2h2v-3h3v-2h2v-1h7v1h3v2h2v2h2v3h2v8h-2v2H10v-2H8v-4H6v-2H4v-3H3v-3H1z" />
      <path fill="var(--chakra-colors-accent)" d="M1 16h5v2h2v2h3v4H7v-2H5v-2H4v-2H1zM12 18h15v2h2v3h2v6h-2v2H11v-2H9v-6h1v-3h2z" />
      <path fill="var(--lb-blue)" d="M23 18h4v2h2v3h2v6h-2v2H11v-2h12v-2h2v-6h-2zM6 21h4v2H6z" />
      <path fill="var(--chakra-colors-accent-emphasized)" d="M11 21h9v6H9v-4h2zM15 15h9v1h3v1H12v-1h3z" />
      <path fill="var(--lb-glint)" d="M15 15h6v1h-6zM13 19h8v1h-8zM11 21h5v2h-3v3h-2zM1 16h5v1H1z" />
      <path fill="var(--chakra-colors-spike)" d="M28 23h2v5h-2zM23 29h5v1h-5zM8 17h4v2H8zM27 17h4v2h-4z" />
    </>
  );
}

function Spring() {
  return (
    <>
      <path fill="var(--lb-shadow)" d="M6 30h24v4H6zM10 28h16v2H10z" />
      <path fill="var(--chakra-colors-accent)" d="M6 30h24v2H6zM9 28h18v2H9z" />
      <g className={styles.coil}>
        {[0, 5, 10].map(dy => (
          <g key={dy} transform={`translate(0 ${dy})`}>
            <path fill="var(--lb-blue)" d="M10 15h6v1h6v1h4v3h-6v-1h-6v-1h-4z" />
            <path fill="var(--chakra-colors-accent-emphasized)" d="M10 17h4v-1h6v-1h6v3h-6v1h-6v1h-4z" />
            <path fill="var(--lb-glint)" d="M11 17h3v-1h4v1h-4v1h-3z" />
          </g>
        ))}
      </g>
      <g className={styles.weight}>
        <path fill="var(--lb-shadow)" d="M14 2h8v2h3v3h2v6h-2v3h-3v2h-8v-2h-3v-3H9V7h2V4h3z" />
        <path fill="var(--lb-copper)" d="M14 2h8v2h2v3h2v6h-2v2h-2v2h-8v-2h-2v-2h-2V7h2V4h2z" />
        <path fill="var(--chakra-colors-spike)" d="M14 2h8v2h2v6h-2v2h-3v2h-7v-2h-2V7h2V4h2z" />
        <path fill="var(--lb-glint)" d="M14 4h5v2h-4v2h-2v2h-1V6h2zM23 11h2v2h-2z" />
      </g>
    </>
  );
}

function Hourglass() {
  return (
    <>
      <path fill="var(--lb-copper)" d="M7 5h2v26H7zM27 5h2v26h-2z" />
      <path fill="var(--lb-shadow)" d="M10 5h16v7h-2v3h-3v6h3v3h2v7H10v-7h2v-3h3v-6h-3v-3h-2z" />
      <path fill="var(--lb-blue)" d="M11 6h14v6h-2v2h-2v2h-2v4h2v2h2v2h2v6H11v-6h2v-2h2v-2h2v-4h-2v-2h-2v-2h-2z" />
      <path fill="var(--chakra-colors-accent-emphasized)" d="M11 7h4v5h2v2h-2v-1h-2v-2h-2zM13 23h2v6h-4v-4h2zM21 7h3v4h-3z" />
      <path fill="var(--chakra-colors-spike)" d="M12 10h12v2h-2v2h-2v2h-1v2h-2v-2h-1v-2h-2v-2h-2zM12 28h2v-1h2v-1h4v1h2v1h2v2H12z" />
      <path className={styles.grains} fill="var(--chakra-colors-spike)" d="M17 18h1v2h-1zM18 21h1v1h-1zM17 23h1v1h-1z" />
      <path fill="var(--lb-glint)" d="M12 7h2v3h-2zM14 10h6v1h-6zM12 25h1v2h-1zM16 26h4v1h-4z" />
      {[2, 30].map(y => (
        <g key={y} transform={`translate(6 ${y})`}>
          <path fill="var(--lb-copper)" d="M0 1h24v3H0z" />
          <path fill="var(--chakra-colors-spike)" d="M0 1h22v2H0z" />
          <path fill="var(--lb-glint)" d="M2 0h11v1H2z" />
        </g>
      ))}
    </>
  );
}

function Chip() {
  return (
    <>
      {[0, 90, 180, 270].map(angle => (
        <g key={angle} transform={`rotate(${angle} 18 18)`}>
          {[7, 11, 15, 19, 23, 27].map(x => (
            <path key={x} fill="var(--chakra-colors-text-muted)" d={`M${x} 2h2v5h-2z`} />
          ))}
        </g>
      ))}
      <path fill="var(--lb-shadow)" d="M4 4h28v28H4z" />
      <path fill="var(--lb-blue)" d="M5 5h26v26H5z" />
      <path fill="var(--chakra-colors-accent-emphasized)" d="M5 5h26v1H6v23H5zM28 27h1v2h-2v-1h1zM8 8h2v2H8z" />
      <path fill="var(--lb-shadow)" d="M9 11h2V9h16v18H9z" />
      {[0, 1, 2, 3].map(row => [0, 1, 2, 3].map(column => (
        <rect key={`${row}-${column}`} x={10.5 + column * 4} y={10.5 + row * 4} width="3" height="3"
          fill={column === 2 && row === 1 ? "var(--chakra-colors-spike)" : column + row < 3 ? "var(--chakra-colors-accent-emphasized)" : "var(--chakra-colors-accent)"} />
      )))}
    </>
  );
}

function Scissors() {
  return (
    <>
      {[false, true].map(flipped => (
        <g key={Number(flipped)} transform={flipped ? "translate(0 36) scale(1 -1)" : undefined}>
          <g className={styles.blade}>
            <path fill="var(--chakra-colors-accent)" d="M11 22h2v-2h2v-2h2v-2h3v-2h3v-2h4v-2h4V8h4v3h-2v2h-3v2h-3v2h-4v2h-3v2h-3v2h-4v2h-2z" />
            <path fill="var(--lb-glint)" d="M14 20h2v-2h2v-2h3v-2h3v-2h4v-2h3V8h4v1h-2v2h-3v2h-4v2h-3v2h-3v2h-3v2h-3z" />
            <path fill="var(--lb-shadow)" d="M4 21h8v2h3v7h-2v2h-2v2H4v-2H2v-2H0v-6h2v-2h2z" />
            <path fill="var(--chakra-colors-spike)" fillRule="evenodd" d="M4 21h10v8h-2v2h-2v2H4v-2H2v-2H1v-5h3zM5 24h6v4H9v2H5v-2H4v-3h1z" />
            <path fill="var(--lb-glint)" d="M4 21h7v1H4zM2 24h1v4H2z" />
          </g>
        </g>
      ))}
      <path fill="var(--lb-shadow)" d="M16 16h4v4h-4z" />
      <path fill="var(--chakra-colors-spike)" d="M17 17h2v2h-2z" />
    </>
  );
}

function Umbrella() {
  return (
    <>
      <path fill="var(--lb-glint)" d="M17 3h2v28h-2z" />
      <path fill="var(--chakra-colors-spike)" d="M17 26h2v6h-2v2h-6v-2H9v-4h3v3h5z" />
      <path fill="var(--lb-copper)" d="M1 18v-4h2v-3h3V9h3V7h4V6h10v1h4v2h3v2h3v3h2v6h-2v-1h-6v1h-2v-1H11v1H9v-1H3v1H1z" />
      <path fill="var(--chakra-colors-spike)" d="M1 18v-4h2v-3h3V9h3V7h4V6h10v1h3v2h3v2h2v3h2v3h-5v1h-3v-1H11v1H9v-1H3v1z" />
      <path fill="var(--lb-copper)" d="M9 17v-5h2V9h2V8h2v2h-2v3h-2v4zM25 17v-4h-2v-3h-2V8h2v1h2v3h2v5z" />
      <path fill="var(--lb-glint)" d="M3 14h2v-3h2V9h3V8h2v2h-2v2H7v3H3zM15 9h2v2h-2v4h-2v-3h2z" />
    </>
  );
}

function Notebook() {
  return (
    <>
      <path fill="var(--lb-shadow)" d="M6 4h24v29H6z" />
      <path fill="var(--lb-glint)" d="M7 4h21v27H7z" />
      <path fill="var(--chakra-colors-accent)" d="M6 3h22v25H6z" />
      <path fill="var(--lb-blue)" d="M8 3h3v25H8zM15 10h10v2H15zM15 15h7v2h-7z" />
      <path fill="var(--chakra-colors-spike)" d="M18 23h5v11h-2v-2h-1v2h-2z" />
    </>
  );
}

const drawings: Record<string, () => React.JSX.Element> = {
  "transformation-of-the-transformer": Kettle,
  "classic-sgd": Spring,
  "time-accounting": Hourglass,
  "intro-gpu-programming": Chip,
  "cut-cross-entropy": Scissors,
  "cross-entropy": Umbrella,
};

export function Specimen({ slug }: { slug: string }) {
  const Drawing = Object.hasOwn(drawings, slug) ? drawings[slug] : Notebook;
  return (
    <svg className={styles.specimen} viewBox="0 0 36 36" shapeRendering="crispEdges" aria-hidden="true">
      <Drawing />
    </svg>
  );
}

function Terrain() {
  return (
    <>
      <path fill="var(--lb-blue)" opacity=".45" d="M0 40h4v-2h5v-2h3v-3h3v-2h3v2h4v3h3v2h4v3h4v-1h4v-2h3v-2h4v-2h4v-3h4v-3h4v-3h4v-2h3v3h3v2h3v3h4v3h3v-2h4v-3h3v-3h3v-3h3v2h2v3h3v2h3v2h3v2h4v36H0z" />
      <path fill="var(--chakra-colors-accent-emphasized)" opacity=".35" d="M75 36h4v-3h4v-3h3v-3h1v3h2v1h-3v2h-2v1h-3v2zM4 40h5v-2h3v-2h3v-3h2v4h-3v2h-4v1z" />
      <path fill="var(--lb-paper)" d="M0 40h5v2h5v2h7v2h6v2h4v2h11v2h19v-2h6v-1h6v-2h6v-2h4v-2h4v-1h8v-3h7v-2h6v33H0z" />
      {[2, 9, 15, 22, 80, 87, 94, 102].map((x, i) => (
        <path key={x} fill="var(--lb-blue)" transform={`translate(${x} ${[36, 39, 45, 47, 46, 39, 42, 32][i]})`}
          d="M0 0h1v3h1v3h1v2H2v2h2v2H3v2h2v2H1v4H0v-4h-4v-2h2v-2h-1v-2h2V8h-1V6h1V3h1z" />
      ))}
      <path fill="var(--lb-paper)" d="M0 49h6v4h7v3h9v2h12v1h34v-2h10v-3h9v-3h10v-3h7v22H0z" />
      <path stroke="var(--lb-blue)" d="M24 60h55m-51 2h8m2 0h27m7 0h3m-33 2h12" />
    </>
  );
}

function Setting({ slug }: { slug: string }) {
  switch (slug) {
    case "transformation-of-the-transformer":
      return (
        <>
          <Terrain />
          <path fill="var(--lb-glint)" d="M76 6h4v1h-2v1h-1v4h1v1h2v1h3v-1h2v2h-2v1h-7v-1h-2v-2h-1V9h1V7h2z" />
          <path fill="var(--lb-blue)" d="M39 50h26v2H39zm2 2h2v6h-2zm20 0h2v6h-2zm-20 6h22v2H41z" />
          <path fill="var(--chakra-colors-spike)" className={styles.flame} d="M45 58v-5h1v2h2v-2h1v-1h1v3h1v-3h2v2h2v-3h1v2h1v2h1v-2h1v5z" />
          <path fill="var(--lb-glint)" d="M48 58v-2h2v1h2v-2h1v1h3v2z" />
          <path className={styles.steam} fill="none" stroke="var(--chakra-colors-accent-emphasized)" d="M37 32v-4h-4v-2h-4v-3h-2v-4h3v-2h4v-3h-2v-2h-4v-2h-2V7m3 23v-1h-4v-2h-3v-4m12-2h3v-2h2v-4" />
        </>
      );
    case "classic-sgd":
      return (
        <>
          <Terrain />
          <path fill="none" stroke="var(--chakra-colors-accent-emphasized)" opacity=".8" strokeDasharray="1 2"
            d="M8 17Q30 -7 52 28Q66 7 80 33Q87 24 94 35" />
          <path fill="var(--lb-blue)" d="M38 53h28v2H38zm3 2h22v4H41z" />
          <path fill="var(--chakra-colors-accent-emphasized)" d="M35 31h4v1h-4zm2-4h2v1h2v1h-2v-1h-2zm28 4h4v1h-4zm-2-3h2v-1h2v1h-2v1h-2z" />
        </>
      );
    case "time-accounting":
      return (
        <>
          <Terrain />
          <g stroke="var(--chakra-colors-accent-emphasized)" fill="none">
            {Array.from({ length: 24 }, (_, i) => (
              <path key={i} d={`M52 9v${i % 3 ? 2 : 4}`} transform={`rotate(${i * 15} 52 35)`} />
            ))}
            <circle cx="52" cy="35" r="28" strokeDasharray="1 3" opacity=".45" />
          </g>
          <path fill="var(--chakra-colors-spike)" d="M71 15h4v4h-4z" />
        </>
      );
    case "intro-gpu-programming":
      return (
        <>
          {[0, 1, 2, 3].map(i => (
            <g key={i} transform={`translate(${i % 2 * 104} ${i > 1 ? 70 : 0}) scale(${i % 2 ? -1 : 1} ${i > 1 ? -1 : 1})`}>
              <path fill="none" stroke="var(--lb-blue)" d="M4 33h33M9 29h10l9-9h9M13 16h12l6 6h6M43 21V9l-5-5M47 20V7M51 20V1M37 26H27l-5 5H12" />
              <path fill="var(--chakra-colors-accent-emphasized)" d="M12 15h3v3h-3zM9 28h2v2H9zM46 6h2v2h-2z" />
              <path className={styles.trace} fill="none" stroke="var(--chakra-colors-spike)" strokeDasharray="5 36" d="M4 33h33M47 20V7" />
            </g>
          ))}
        </>
      );
    case "cut-cross-entropy":
      return (
        <g transform="translate(6 19)">
          {[[0, 1, 2, 3, 4, 5, 6, 7, 8], [9, 10, 11, 12]].map((columns, side) => (
            <g key={side} className={side ? styles.offcut : undefined}>
              {columns.map(x => [0, 1, 2, 3, 4].map(y => (
                <rect key={`${x}-${y}`} x={x * 7} y={y * 7} width="5" height="5"
                  fill={x % 5 === y ? "var(--chakra-colors-spike)" : "var(--chakra-colors-accent-emphasized)"}
                  opacity={side ? (x % 5 === y ? 1 : .5) : .17} />
              )))}
            </g>
          ))}
          <path d="M60 -6v43" stroke="var(--chakra-colors-spike)" strokeDasharray="1 2" />
        </g>
      );
    case "cross-entropy":
      return (
        <>
          <Terrain />
          <path fill="var(--lb-blue)" d="M20 17v-3h4v-3h8V9h6V6h10v2h4v2h6V8h12v2h3v3h6v2h4v2z" />
          <g className={styles.rain} fill="var(--chakra-colors-accent-emphasized)">
            {Array.from({ length: 57 }, (_, i) => (
              <path key={i} d="M0 0v3h-1v2h-1V3h1V0z" opacity={i % 2 ? .7 : .35}
                transform={`translate(${9 + i * 19 % 88} ${17 + i * 13 % 35})`} />
            ))}
          </g>
        </>
      );
    default:
      return <Terrain />;
  }
}

export function Plate({ slug }: { slug: string }) {
  const Drawing = Object.hasOwn(drawings, slug) ? drawings[slug] : Notebook;
  return (
    <svg className={styles.plate} viewBox="0 0 104 70" shapeRendering="crispEdges" aria-hidden="true">
      <g fill="var(--chakra-colors-accent-emphasized)" opacity=".6">
        <path d="M12 10h1v5h-1zm-2 2h5v1h-5zm58 5h1v3h-1zm-1 1h3v1h-3zm24-9h1v1h-1zM21 9h1v1h-1zM8 24h1v1H8zm42-10h1v1h-1zM58 5h1v1h-1zM75 8h1v1h-1z" />
      </g>
      <Setting slug={slug} />
      <g transform={`translate(34 ${slug === "classic-sgd" ? 19 : slug === "transformation-of-the-transformer" ? 18 : 17})`}>
        <g className={styles.object}><Drawing /></g>
      </g>
    </svg>
  );
}
