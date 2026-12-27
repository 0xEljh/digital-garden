import type { Figure } from "./compile";

type Definition<K extends Figure["kind"]> = {
  description: string;
  example: string;
  validate(fields: Record<string, unknown>): Extract<Figure, { kind: K }>;
};

function example(yaml: string) {
  return `\`\`\`garden\n${yaml}\n\`\`\``;
}

function integer(field: string, value: unknown, low: number, high: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < low || value > high) {
    throw new Error(`${field}: use an integer from ${low} to ${high}`);
  }
  return value;
}

export const registry = {
  waves: {
    description:
      "frequency: 1–11 Hz; samples: 2–24 samples per second (both integers). " +
      "Compare the original cosine with the slowest one through the same dots. " +
      "The caption identifies matching frequencies, stillness or the two-samples-per-cycle boundary.",
    example: example(`kind: waves
frequency: 7
samples: 10`),
    validate(data) {
      return {
        kind: "waves",
        frequency: integer("waves.frequency", data.frequency, 1, 11),
        samples: integer("waves.samples", data.samples, 2, 24),
      };
    },
  },
  temperature: {
    description:
      "words: 2–6 distinct labels (up to 64 characters each); scores: one score from −10 to 10 per label; " +
      "initial: unitless temperature from 0.25 to 3 in steps of 0.05. " +
      "Compare probabilities (%) with temperature 1. The caption reports the odds of the first label versus the second.",
    example: example(`kind: temperature
words: [boil, whistle, sing]
scores: [3, 2, 1]
initial: 0.7`),
    validate({ words, scores, initial }) {
      if (!Array.isArray(words) || words.length < 2 || words.length > 6 ||
          !words.every(word => typeof word === "string" && word.trim() && word.length <= 64) ||
          new Set(words.map(word => word.trim())).size !== words.length) {
        throw new Error("temperature.words: use 2–6 distinct labels of 1–64 characters each");
      }
      if (!Array.isArray(scores) || scores.length !== words.length ||
          !scores.every(score => typeof score === "number" && Math.abs(score) <= 10)) {
        throw new Error("temperature.scores: use one number from −10 to 10 per label");
      }
      if (typeof initial !== "number" || initial < 0.25 || initial > 3 || !Number.isInteger(initial * 20)) {
        throw new Error("temperature.initial: use 0.25 to 3 in steps of 0.05");
      }
      return { kind: "temperature", words: words.map(word => word.trim()), scores, initial };
    },
  },
  checkpoints: {
    description:
      "layers: 2–12 layers; segment: 1–layers, dividing layers evenly (both integers). " +
      "Compare saved outputs after the forward pass with those needed to rebuild the last segment. " +
      "The caption counts equal-sized output slots at peak and layers run twice.",
    example: example(`kind: checkpoints
layers: 12
segment: 3`),
    validate(data) {
      const layers = integer("checkpoints.layers", data.layers, 2, 12);
      const segment = integer("checkpoints.segment", data.segment, 1, layers);
      if (layers % segment !== 0) throw new Error("checkpoints.segment: use a divisor of layers");
      return { kind: "checkpoints", layers, segment };
    },
  },
  pages: {
    description:
      "capacity: 4–16 token slots; size: 2–capacity slots per page, dividing capacity evenly; " +
      "tokens: 1–capacity tokens in use (all integers). Compare one reservation with whole pages allocated on demand. " +
      "The caption counts slots in use, reserved but empty, and free for other requests.",
    example: example(`kind: pages
capacity: 16
size: 4
tokens: 6`),
    validate(data) {
      const capacity = integer("pages.capacity", data.capacity, 4, 16);
      const size = integer("pages.size", data.size, 2, capacity);
      if (capacity % size !== 0) throw new Error("pages.size: use a divisor of capacity");
      return { kind: "pages", capacity, size, tokens: integer("pages.tokens", data.tokens, 1, capacity) };
    },
  },
  softmax: {
    description:
      "Fixed example, no extra fields. A, B and C start at 1, 2 and 3 logits. " +
      "Shift all scores or only A by −5 to +10 logits (initially +2 to all). " +
      "The caption explains how changing the score gaps affects probabilities (%).",
    example: example("kind: softmax"),
    validate() {
      return { kind: "softmax" };
    },
  },
} satisfies { [K in Figure["kind"]]: Definition<K> };

export function validateFigure(data: Record<string, unknown>): Figure {
  const { kind } = data;
  if (typeof kind !== "string" || !Object.hasOwn(registry, kind)) {
    throw new Error(`figure.kind: choose one of ${Object.keys(registry).join(", ")}`);
  }
  const figure = registry[kind as Figure["kind"]].validate(data);
  if (Object.keys(data).some(key => !Object.hasOwn(figure, key))) {
    throw new Error(`${kind}: use only ${Object.keys(figure).join(", ")}`);
  }
  return figure;
}
