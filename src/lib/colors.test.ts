import { describe, expect, it } from "vitest";
import sample from "../data/models.sample.json";
import { assignColors } from "./colors.ts";
import { groupFamilies } from "./families.ts";
import type { Dataset } from "./types.ts";

describe("assignColors", () => {
  const families = groupFamilies((sample as Dataset).models);
  const colors = assignColors(families);

  it("gives every model its own line color", () => {
    expect(new Set(families.map((f) => colors.get(f.id)!.stroke)).size).toBe(families.length);
  });

  it("gives every lab its own color", () => {
    const labs = new Map(families.map((f) => [f.creator.id, colors.get(f.id)!.creatorSwatch]));
    expect(new Set(labs.values()).size).toBe(labs.size);
  });
});
