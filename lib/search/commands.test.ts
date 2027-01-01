import { describe, expect, test } from "bun:test";
import {
  COMMANDS,
  matchCommandCompletions,
  matchCommands,
  parseInput,
} from "./commands";

describe("parseInput", () => {
  test("plain text is search mode", () => {
    expect(parseInput("")).toEqual({ mode: "search", query: "" });
    expect(parseInput("attention")).toEqual({ mode: "search", query: "attention" });
  });

  test("a leading slash is command mode", () => {
    expect(parseInput("/")).toEqual({ mode: "command", verb: "", arg: "" });
    expect(parseInput("/random")).toEqual({ mode: "command", verb: "random", arg: "" });
  });

  test("verb is lowercased; arg is the remainder after a space", () => {
    expect(parseInput("/RANDOM")).toEqual({ mode: "command", verb: "random", arg: "" });
    expect(parseInput("/goto posts")).toEqual({
      mode: "command",
      verb: "goto",
      arg: "posts",
    });
  });
});

describe("matchCommands", () => {
  test("empty verb lists the browsable commands and hides eggs", () => {
    const listed = matchCommands(COMMANDS, "");
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.every((c) => c.kind !== "egg")).toBe(true);
    expect(listed.some((c) => c.verb === "random")).toBe(true);
  });

  test("a verb fragment fuzzy-filters the list", () => {
    expect(matchCommands(COMMANDS, "rand").map((c) => c.verb)).toEqual(["random"]);
  });

  test("a matching fragment can surface an otherwise-hidden egg", () => {
    expect(matchCommands(COMMANDS, "whoami").map((c) => c.verb)).toContain("whoami");
  });

  test("no match yields an empty list", () => {
    expect(matchCommands(COMMANDS, "zzzzz")).toEqual([]);
  });
});

describe("the theme command", () => {
  const command = COMMANDS.find((c) => c.verb === "theme")!;

  test("completes a display name from its prefix", () => {
    expect(matchCommandCompletions(command, "n").map((item) => item.value)).toEqual(["nier"]);
  });

  test("switches to a named display and refuses an unknown one", () => {
    let theme = "kanagawa";
    let printed = "";
    const run = (arg: string) => command.run({
      navigate: () => {},
      printLine: (line) => { printed = line; },
      records: [],
      theme,
      setTheme: (next) => { theme = next; },
    }, arg);

    run("nier");
    expect(theme).toBe("nier");
    expect(printed).toContain("display: nier");

    run("unknown");
    expect(theme).toBe("nier");
    expect(printed).toContain("unknown display");
  });
});
