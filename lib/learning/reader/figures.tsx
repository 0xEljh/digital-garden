import { useState, type ReactElement } from "react";
import type { Figure } from "../compile";
import { Scale } from "./scale";
import { Softmax, probabilities } from "./softmax";
import { Waves } from "./waves";

type Data<K extends Figure["kind"]> = Extract<Figure, { kind: K }>;

function Temperature({ words, scores, initial }: Data<"temperature">) {
  const [temperature, setTemperature] = useState(initial);
  const shares = probabilities(scores, temperature);
  const baseline = probabilities(scores);
  const odds = Math.exp((scores[0] - scores[1]) / temperature);
  return (
    <figure className="wr-figure">
      <Scale label="Temperature" ticks={[0.25, 1, 2, 3]} step={0.05}
        value={temperature} change={setTemperature} />
      <div className="wr-bars">
        {words.map((word, i) => (
          <div key={word}>
            <span>{word}</span>
            <span aria-hidden="true" className="wr-track">
              <span style={{ width: `${shares[i]}%` }} />
              <i style={{ left: `${baseline[i]}%` }} />
            </span>
            <span>{shares[i] < 0.05 ? "<0.1%" : `${shares[i].toFixed(1)}%`}</span>
          </div>
        ))}
      </div>
      <figcaption>
        The thin lines mark the probabilities at temperature 1.{" "}
        <span aria-live="polite" aria-atomic="true">At {temperature.toFixed(2)}, “{words[0]}” is{" "}
          <strong>{odds < .01 || odds > 10000 ? odds.toExponential(2) : odds.toFixed(2)} times</strong>{" "}
          as likely as “{words[1]}”.</span>
      </figcaption>
    </figure>
  );
}

function Checkpoints({ layers, segment }: Data<"checkpoints">) {
  const [step, setStep] = useState(segment);
  const kept = layers / step;
  const sizes = Array.from({ length: layers }, (_, i) => i + 1).filter(n => layers % n === 0);
  return (
    <figure className="wr-figure">
      <div className="wr-interval" role="group" aria-label="Save an output every how many layers?">
        <span>Layers per segment</span>
        <div>{sizes.map(size => (
          <button key={size} type="button" aria-pressed={size === step}
            onClick={() => setStep(size)}>{size}</button>
        ))}</div>
      </div>
      {["After the forward pass", "Rebuilding the last segment"].map((label, row) => (
        <div key={label} className="wr-strip">
          <span>{label} <strong>{row ? kept + step - 1 : kept} / {layers}</strong></span>
          <div className="wr-cells" aria-hidden="true">
            {Array.from({ length: layers }, (_, i) => (
              <i key={i} className={(i + 1) % step === 0 ? "wr-kept" : row && i >= layers - step ? "wr-rebuilt" : ""}>{i + 1}</i>
            ))}
          </div>
        </div>
      ))}
      <figcaption aria-live="polite" aria-atomic="true">
        <span className="wr-key">{kept} saved</span> + <span className="wr-key wr-hatch">{step - 1} rebuilt</span> ={" "}
        <strong>{kept + step - 1} slots at peak.</strong>{" "}
        {kept === layers ? "No extra work." : `${layers - kept} of ${layers} layers run twice.`}
      </figcaption>
    </figure>
  );
}

function Pages({ tokens: initial, size, capacity: total }: Data<"pages">) {
  const [tokens, setTokens] = useState(initial);
  const paged = Math.ceil(tokens / size) * size;
  const ticks = Array.from({ length: total / size }, (_, i) => (i + 1) * size);
  return (
    <figure className="wr-figure">
      <Scale label="Tokens so far" ticks={[1, ...ticks]} step={1}
        value={tokens} change={setTokens} />
      {["One reservation", `Pages of ${size}`].map((label, row) => {
        const capacity = row ? paged : total;
        return (
          <div key={label} className="wr-strip">
            <span>{label} <strong>{capacity} slots</strong></span>
            <div className="wr-pages" aria-hidden="true">
              {Array.from({ length: row ? total / size : 1 }, (_, group) => (
                <div key={group} className="wr-cells">
                  {Array.from({ length: row ? size : total }, (_, i) => {
                    const index = group * size + i;
                    return <i key={i} className={index < tokens ? "wr-kept" : index < capacity ? "wr-rebuilt" : ""} />;
                  })}
                </div>
              ))}
            </div>
          </div>
        );
      })}
      <figcaption aria-live="polite" aria-atomic="true">
        <span className="wr-key">In use: {tokens}.</span>{" "}
        <span className="wr-key wr-hatch">Reserved but empty:</span>{" "}
        {total - tokens} in one block, {paged - tokens} with pages.{" "}
        <strong>{total - paged} slots free for other requests.</strong>
      </figcaption>
    </figure>
  );
}

export function Illustration({ data }: { data: Figure }): ReactElement {
  switch (data.kind) {
    case "softmax": return <Softmax />;
    case "temperature": return <Temperature {...data} />;
    case "checkpoints": return <Checkpoints {...data} />;
    case "pages": return <Pages {...data} />;
    case "waves": return <Waves {...data} />;
  }
}
