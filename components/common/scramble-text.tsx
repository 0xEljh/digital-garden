import { useEffect, useState } from "react";

const CHARACTERS = "!@#$%^&*()_+-=[]{}|;:,.<>?/~`ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const STEP_MS = 14;
const STEPS = 14;

const scramble = (text: string) =>
  text.replace(/\S/g, () => CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]);

/** Shows random glyphs in the shape of `text`, then calls `onComplete`. */
export const ScrambleText = ({ text, onComplete }: { text: string; onComplete: () => void }) => {
  const [step, setStep] = useState(0);
  const [displayText, setDisplayText] = useState("");

  useEffect(() => {
    if (step === STEPS) return onComplete();
    const id = setTimeout(() => {
      setDisplayText(scramble(text));
      setStep(step + 1);
    }, STEP_MS);
    return () => clearTimeout(id);
  }, [onComplete, step, text]);

  return <span style={{ whiteSpace: "pre" }}>{displayText}</span>;
};
