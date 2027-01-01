import { test, expect, describe } from "bun:test";
import {
  slugifyCategory,
  labelForCategory,
} from "./categories";

describe("slugifyCategory", () => {
  test("lowercases and hyphenates spaces", () => {
    expect(slugifyCategory("Deep Learning")).toBe("deep-learning");
  });
  test("trims surrounding whitespace", () => {
    expect(slugifyCategory("  GPU  ")).toBe("gpu");
  });
  test("collapses runs of non-alphanumerics", () => {
    expect(slugifyCategory("C / C++")).toBe("c-c");
  });
});

describe("labelForCategory", () => {
  test("defaults to lowercase words", () => {
    expect(labelForCategory("Deep Learning")).toBe("deep learning");
    expect(labelForCategory("machine-learning")).toBe("machine learning");
  });
});
