import { createContext, useContext } from "react";
import type { LineRange } from "@/lib/viz/code-lines";

const CodeHighlightContext = createContext<readonly LineRange[] | null>(null);

export const CodeHighlightProvider = CodeHighlightContext.Provider;

export function useCodeHighlight(): readonly LineRange[] | null {
  return useContext(CodeHighlightContext);
}
