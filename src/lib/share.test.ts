import { describe, expect, it } from "vitest";
import sample from "../data/models.sample.json";
import { groupFamilies, type Family } from "./families.ts";
import { DEFAULT_PREFS, type Prefs } from "./prefs.ts";
import { familySlugs, searchToPrefs, viewToSearch } from "./share.ts";
import { hasCost, type Dataset } from "./types.ts";

const families = groupFamilies((sample as Dataset).models.filter(hasCost));
const slugs = familySlugs(families);
const idOf = (name: string) => families.find((f) => f.name === name)!.id;
const opus = idOf("Claude Opus 5.6");
const sol = idOf("GPT-6.2 Sol");

const visible = (p: Prefs) => new Set(families.filter((f) => p.overrides[f.id] ?? p.base === "all").map((f) => f.id));
const roundTrip = (p: Prefs) => searchToPrefs(viewToSearch(p, visible(p), slugs), slugs);

describe("shared views", () => {
  it("keeps the URL clean for the default view", () => {
    expect(viewToSearch(DEFAULT_PREFS, new Set([opus]), slugs)).toBe("");
    expect(searchToPrefs("", slugs)).toBeNull();
    expect(searchToPrefs("?utm_source=x", slugs)).toBeNull();
  });

  it("lists the shown models by readable name", () => {
    const prefs: Prefs = { view: "cost", scale: "linear", pareto: true, base: "none", overrides: { [opus]: true, [sol]: true } };
    expect(viewToSearch(prefs, visible(prefs), slugs)).toBe("?models=claude-opus-5.6,gpt-6.2-sol&pareto=1&scale=linear");
    expect(roundTrip(prefs)).toEqual(prefs);
  });

  it("pins the exact models when the default selection was edited", () => {
    const search = viewToSearch({ ...DEFAULT_PREFS, overrides: { [sol]: false } }, new Set([opus]), slugs);
    expect(searchToPrefs(search, slugs)).toMatchObject({ base: "none", overrides: { [opus]: true } });
  });

  it("round-trips everything, everything but one, and nothing", () => {
    for (const prefs of [
      { ...DEFAULT_PREFS, base: "all" },
      { ...DEFAULT_PREFS, base: "all", overrides: { [sol]: false } },
      { ...DEFAULT_PREFS, base: "none" },
    ] as Prefs[]) {
      expect(roundTrip(prefs)).toEqual(prefs);
    }
  });

  it("links to the ranking without touching the visitor's cost chart settings", () => {
    const saved: Prefs = { ...DEFAULT_PREFS, scale: "linear", base: "none", overrides: { [opus]: true } };
    const search = viewToSearch({ ...saved, view: "scores" }, new Set([opus]), slugs);
    expect(search).toBe("?view=scores");
    expect(searchToPrefs(search, slugs, saved)).toEqual({ ...saved, view: "scores" });
  });

  it("skips unknown models, and ignores a list with none it knows", () => {
    expect(searchToPrefs("?models=gone-1,claude-opus-5.6", slugs)?.overrides).toEqual({ [opus]: true });
    expect(searchToPrefs("?models=gone-1", slugs)).toBeNull();
  });

  it("gives every model a distinct URL-safe slug, even when two labs share a name", () => {
    expect(new Set(slugs.values()).size).toBe(families.length);
    for (const slug of slugs.values()) expect(slug).toMatch(/^[a-z0-9][a-z0-9.-]*$/);
    const twin = (id: string, name: string) => ({ id: `${id}:beam`, creator: { id, name } }) as Family;
    expect([...familySlugs([twin("a", "Lab A"), twin("b", "Lab B")]).values()]).toEqual(["lab-a-beam", "lab-b-beam"]);
  });
});
