import { useId, useState, type CSSProperties } from "react";

function signed(value: number) {
  if (value === 0) return "0";
  return value > 0 ? `+${value}` : `−${-value}`;
}

const base = [1, 2, 3];
const letters = "ABC";

export function probabilities(scores: number[], temperature = 1) {
  const max = Math.max(...scores);
  const weights = scores.map(z => Math.exp((z - max) / temperature));
  const total = weights.reduce((sum, w) => sum + w, 0);
  return weights.map(w => 100 * w / total);
}

const initial = probabilities(base);

function percent(p: number) {
  if (p < 0.05) return "<0.1%";
  if (p > 99.95) return ">99.9%";
  return `${p.toFixed(1)}%`;
}

function shiftCaption(shift: number, onlyA: boolean, probability: number) {
  if (shift === 0) return "Back at the starting scores. Try adding 2 to A alone, then to all three.";
  if (!onlyA) return `Each score ${shift < 0 ? "falls" : "rises"} by ${Math.abs(shift)}. The gaps between scores stay the same, and so do the probabilities.`;
  if (shift === 2) return `A and C now tie at 3. Each has a probability of ${percent(probability)}.`;
  if (shift === 1) return "A catches up to B. They now have the same score and the same probability.";
  if (shift > 2) return `A overtakes C with ${percent(probability)} of the probability. B and C lose ground even though their scores haven’t changed.`;
  return `A’s probability drops to ${percent(probability)}. Both B and C gain probability even though their scores haven’t changed.`;
}

function Stepper({ id, value, change }: {
  id: string;
  value: number;
  change: (value: number) => void;
}) {
  const min = -5;
  const max = 10;
  return (
    <div className="px-stepper">
      <button type="button" aria-label="Decrease shift" disabled={value === min} onClick={() => change(value - 1)}>−</button>
      <div>
        <input type="range" id={id} aria-label="Shift" min={min} max={max} step={1} value={value}
          onChange={event => change(event.currentTarget.valueAsNumber)}
          style={{ "--position": `${100 * (value - min) / (max - min)}%` } as CSSProperties}
        />
        <div className="px-ticks" aria-hidden="true">
          {Array.from({ length: max - min + 1 }, (_, i) => (
            <span key={i}>{i === 0 || i === max - min || i + min === 0 ? signed(i + min) : ""}</span>
          ))}
        </div>
      </div>
      <button type="button" aria-label="Increase shift" disabled={value === max} onClick={() => change(value + 1)}>+</button>
    </div>
  );
}

export function Softmax() {
  const [shift, setShift] = useState(2);
  const [onlyA, setOnlyA] = useState(false);
  const id = useId();
  const scores = base.map((z, i) => z + (onlyA && i !== 0 ? 0 : shift));
  const shares = probabilities(scores);
  // A fixed axis from −4 to 13 covers every score in both modes.
  const position = (z: number) => `${100 * (z + 4) / 17}%`;
  return (
    <>
      <figure className="px-figure" aria-label="Changing logits and softmax probabilities">
        <div className="px-shift-controls">
          <label htmlFor={id}>Shift <strong>{signed(shift)}</strong></label>
          <Stepper id={id} value={shift} change={setShift} />
          <div className="px-choice" role="group" aria-label="Apply shift to">
            <button type="button" aria-pressed={!onlyA} onClick={() => setOnlyA(false)}>All scores</button>
            <button type="button" aria-pressed={onlyA} onClick={() => setOnlyA(true)}>Only A</button>
          </div>
        </div>
        <div className="px-soft-chart">
          <div className="px-soft-head" aria-hidden="true">
            <span>Score (logit)</span><span>Probability</span>
          </div>
          {scores.map((score, i) => (
            <div className="px-soft-row" key={i} role="img"
              aria-label={`${letters[i]}: score ${base[i]} to ${score}, probability ${percent(initial[i])} to ${percent(shares[i])}`}>
              <b>{letters[i]}</b>
              <span className="px-score">
                <span>{base[i]}</span><span>→</span><strong>{String(score).replace("-", "−")}</strong>
              </span>
              <div className="px-plot" style={{
                "--start": position(base[i]), "--end": position(score),
              } as CSSProperties}>
                <i /><i />
              </div>
              <div className="px-probability" style={{ "--start": `${initial[i]}%` } as CSSProperties}>
                <i style={{ width: `${shares[i]}%` }} />
              </div>
              <strong>{percent(shares[i])}</strong>
            </div>
          ))}
          <div className="px-soft-key"><i /> Before the shift</div>
        </div>
        <figcaption aria-live="polite" aria-atomic="true">
          {shiftCaption(shift, onlyA, shares[0])}
        </figcaption>
      </figure>
      <div className="wr-equation" role="math" aria-label="The common factor e to the c cancels from the top and bottom, leaving e to the first divided by the sum of e to the first, second and third.">
        <span className="wr-fraction">
          <span><b>e<sup>c</sup></b> · e<sup>1</sup></span>
          <span><b>e<sup>c</sup></b> · (e<sup>1</sup> + e<sup>2</sup> + e<sup>3</sup>)</span>
        </span>
        <span>=</span>
        <span className="wr-fraction">
          <span>e<sup>1</sup></span><span>e<sup>1</sup> + e<sup>2</sup> + e<sup>3</sup></span>
        </span>
      </div>
    </>
  );
}
