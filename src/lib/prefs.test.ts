import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, parsePrefs, serializePrefs, type Prefs } from "./prefs.ts";

describe("prefs", () => {
  it("round-trips a customized view", () => {
    const prefs: Prefs = { view: "scores", scale: "linear", pareto: true, base: "none", overrides: { a: true, b: false } };
    expect(parsePrefs(serializePrefs(prefs))).toEqual(prefs);
  });

  it("saves nothing for defaults, so new defaults apply later", () => {
    expect(serializePrefs(DEFAULT_PREFS)).toBe("{}");
  });

  it.each([null, "", "nope", "null", "[]", '{"view":2,"scale":"cubic","pareto":1,"base":"x","overrides":null}'])(
    "falls back to defaults for %s",
    (raw) => {
      expect(parsePrefs(raw)).toEqual(DEFAULT_PREFS);
    },
  );
});
