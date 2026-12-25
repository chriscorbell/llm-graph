import { describe, expect, it } from "vitest";
import type { Dataset, Model } from "../src/lib/types.ts";
import { checkDataset, summarize } from "./check-data.ts";

const model: Model = {
  id: "m",
  name: "GPT-6 Sol (max)",
  slug: "gpt-6-sol",
  creator: { id: "o", name: "OpenAI" },
  releaseDate: "2026-09-22",
  intelligence: 47,
  costPerTask: 1.05,
  indexCost: 800,
  priceInput: 1,
  priceOutput: 5,
};
const dataset = (count: number, indexVersion = 5.1, patch: Partial<Model> = {}): Dataset => ({
  fetchedAt: "2026-12-25T00:00:00.000Z",
  indexVersion,
  models: Array.from({ length: count }, (_, i) => ({ ...model, id: `m${i}`, ...patch })),
});

describe("checkDataset", () => {
  it("accepts data about the size of what's live", () => {
    expect(checkDataset(dataset(95), summarize(dataset(110)))).toEqual({ errors: [], warnings: [] });
  });

  it("rejects a sharp drop in models", () => {
    expect(checkDataset(dataset(60), summarize(dataset(110))).errors).not.toEqual([]);
  });

  it("only warns about a drop when the index version changed", () => {
    const { errors, warnings } = checkDataset(dataset(60, 6), summarize(dataset(110)));
    expect(errors).toEqual([]);
    expect(warnings).not.toEqual([]);
  });

  it("rejects empty data even with nothing to compare against", () => {
    expect(checkDataset(dataset(0), null).errors).toHaveLength(1);
  });

  it("rejects a drop in scored models even when the ones with a cost hold steady", () => {
    const uncosted = { ...model, costPerTask: null };
    const live = { ...dataset(10), models: [...dataset(10).models, ...Array(90).fill(uncosted)] };
    expect(checkDataset(dataset(10), summarize(live)).errors).toHaveLength(1);
  });

  it("accepts a live site from before scored models were counted", () => {
    const { scored: _, ...old } = summarize(dataset(110));
    expect(checkDataset(dataset(110), old)).toEqual({ errors: [], warnings: [] });
  });

  it("warns when a field is missing from every model", () => {
    expect(checkDataset(dataset(3, 5.1, { indexCost: null }), null).warnings).toEqual(["no model has a value for indexCost"]);
  });
});
