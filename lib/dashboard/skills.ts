// Reviewed public summaries only. These keys also gate incoming report labels.
const descriptions: Record<string, string> = {
  "address-feedback": "Respond to each design review comment and explain which changes to make.",
  "browser-qa": "Test a live site in the browser, look for bugs and turn findings into regression tests.",
  "cleanup-basic": "Remove redundant documentation and tests.",
  colorfigures: "Build interactive, hand-drawn isometric models of everyday objects and machines.",
  delicate: "Show proposed edits for review before applying them.",
  "design-docs": "Write a design document that explains the problem, options and proposed solution.",
  "design-review": "Check a design for logic errors, blind spots and overlooked alternatives.",
  "designing-deep-modules": "Find simpler module interfaces that hide more of the implementation.",
  "find-docs": "Look up current library and tool documentation with Context7.",
  "github-attachments": "Attach screenshots or videos to GitHub issues and pull requests without committing the files.",
  "github-cli": "Browse GitHub code, issues, pull requests and workflow runs from the command line.",
  "high-standards": "Revisit a task or recent result and look for ways to improve it beyond the original requirements.",
  "implementation-review": "Review a code change alongside its tests and verification results.",
  minicharts: "Turn data into interactive, hand-drawn charts shaped like the things they measure.",
  pr: "Write the description for a pull request.",
  research: "Investigate a question using primary sources and record the findings in Markdown.",
  retro: "Review a coding session and suggest improvements for the next one.",
  splice: "Divide a task into independently verifiable parts and coordinate the agents doing the work.",
  "splice-pr": "Split work into independently reviewable pull requests and coordinate the agents preparing them.",
  statechart: "Check a model for broken rules and diagram the shortest path to each failure.",
  "technical-writing": "Write or review technical documentation for clarity, structure and consistent language.",
  tinycharts: "Illustrate how a process works with an interactive, hand-drawn diagram.",
  wizard: "Build an interactive Bash guide for steps that require human input.",
  "writing-for-agents": "Write skill definitions and project instructions for coding agents.",
};

export const skillNames = Object.keys(descriptions);

const revision = "8aeb9f26a3d488fccc4fa062b486b7fe1a6ad657";

export function skillInfo(name: string) {
  if (!Object.hasOwn(descriptions, name)) throw Error("Unknown skill");
  // Tinycharts is distributed separately and has no verified public source.
  const href = name === "tinycharts" ? null :
    `https://github.com/0xEljh/dotfiles/blob/${revision}/ai-tools/shared/skills/${name}/SKILL.md`;
  return { href, description: descriptions[name] };
}
