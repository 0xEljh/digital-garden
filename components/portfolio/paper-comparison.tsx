import { useId, useState } from "react";
import { computer, intake, lamp, outfeed, returnFeed, shade, turn } from "./paper-art";
import styles from "./project.module.css";

const arxivId = "2611.38977";

export function PaperLinks({ abstract }: { abstract: string }) {
  return (
    <>
      <a href={abstract}>arXiv<span>:{arxivId}</span>&nbsp;↗</a>
      <a href={`https://arxiv.org/pdf/${arxivId}v1`}>PDF ↗</a>
    </>
  );
}

// Figure 5a, DFT row. All four fits use the same round-six training data.
const objectives = {
  dft: { name: "Dynamic Fine-Tuning", score: "22.2%" },
  asft: { name: "Anchored Supervised Fine-Tuning", score: "66.8%" },
  sft: { name: "Supervised Fine-Tuning", score: "54.2%" },
  kl: { name: "Supervised Fine-Tuning + KL", score: "51.7%" },
};

type Layer = { art: string; row: number };

// The paper doubles back at each turn, reversing the row order of the highlight.
function Characters({ layer, from = 0, to = 0 }: { layer: Layer; from?: number; to?: number }) {
  const lines = layer.art.split("\n");
  return lines.map((line, index) => {
    const delay = from + (to - from) * index / Math.max(1, lines.length - 1);
    return (
      <text
        key={index}
        y={(layer.row + index) * 11.765}
        textLength={line.length * 7.59}
        lengthAdjust="spacingAndGlyphs"
        style={delay ? { animationDelay: `${delay}ms` } : undefined}
      >
        {line.replaceAll(" ", "\u00a0")}
      </text>
    );
  });
}

function FeedbackLoop({ score }: { score: string }) {
  return (
    <svg className={styles.loop} viewBox="0 0 1210 1025" aria-hidden="true">
      <g className={styles.shadow}><Characters layer={shade} /></g>
      <Characters layer={computer} />
      <g className={styles.lamp}><Characters layer={lamp} /></g>
      <g key={score} className={styles.tape}>
        <Characters layer={outfeed} from={0} to={200} />
        <Characters layer={turn} from={520} to={200} />
        <Characters layer={returnFeed} from={960} to={520} />
        <Characters layer={intake} from={960} to={1160} />
      </g>
      <g transform="matrix(1 .16 0 1 346 524)" textAnchor="middle">
        <text className={styles.score} key={score} y="6">{score}</text>
        <text className={styles.success} y="79">mean success</text>
      </g>
    </svg>
  );
}

export function PaperComparison() {
  const [weighted, setWeighted] = useState(true);
  const [anchored, setAnchored] = useState(false);
  const result = weighted
    ? anchored ? objectives.asft : objectives.dft
    : anchored ? objectives.kl : objectives.sft;
  const description = useId();

  return (
    <>
      <figure>
        <FeedbackLoop score={result.score} />
        <figcaption>
          <p role="status">
            {result.name}<span className={styles.srOnly}> · {result.score} mean success</span>
          </p>
          <p id={description}>
            200 cases × 3 runs · <a href={`https://arxiv.org/html/${arxivId}v1#S4.F5`}>Figure 5a ↗</a>
          </p>
        </figcaption>
      </figure>
      <fieldset aria-describedby={description}>
        <legend>Compare training objectives</legend>
        <label>
          <input type="checkbox" checked={weighted} onChange={event => setWeighted(event.target.checked)} />
          Weight by token probability
        </label>
        <label>
          <input type="checkbox" checked={anchored} onChange={event => setAnchored(event.target.checked)} />
          Anchor to the base model
        </label>
      </fieldset>
    </>
  );
}
