import { describe, expect, test } from "bun:test";
import { ChakraProvider } from "@chakra-ui/react";
import { renderToStaticMarkup } from "react-dom/server";
import { system } from "@/components/ui/provider";
import { CodeBlock } from "./code-block";
import { CodeHighlightProvider } from "./code-highlight-context";

function codeElement(source: string, language = "triton") {
  return <code className={`language-${language}`}>{source}</code>;
}

function render(node: React.ReactNode): string {
  return renderToStaticMarkup(<ChakraProvider value={system}>{node}</ChakraProvider>);
}

describe("CodeBlock rendering paths", () => {
  test("keeps ordinary code on the unlinked rendering path", () => {
    const html = render(<CodeBlock>{codeElement("\n  alpha()\n")}</CodeBlock>);

    expect(html).toContain("alpha()");
    expect(html).not.toContain("data-code-line");
  });

  test("keeps Mermaid on its dedicated rendering path", () => {
    const html = render(
      <CodeBlock>{codeElement("graph TD; A--&gt;B", "mermaid")}</CodeBlock>,
    );

    expect(html).toContain("Rendering diagram...");
    expect(html).not.toContain("data-code-line");
  });

  test("renders canonical linked lines and active markers", () => {
    const html = render(
      <CodeHighlightProvider value={[{ from: 2, to: 3 }]}>
        <CodeBlock>{codeElement("\nfirst()\n\n  third()\n")}</CodeBlock>
      </CodeHighlightProvider>,
    );

    expect(html.match(/data-code-line=/g)).toHaveLength(3);
    expect(html.match(/data-active="true"/g)).toHaveLength(2);
    expect(html).toContain("  third()");
  });

  test("fails server rendering when a linked range drifts out of bounds", () => {
    expect(() => render(
      <CodeHighlightProvider value={[{ from: 3, to: 4 }]}>
        <CodeBlock>{codeElement("first()\nsecond()\nthird()")}</CodeBlock>
      </CodeHighlightProvider>,
    )).toThrow("Code range 3-4 exceeds 3 lines");
  });
});
