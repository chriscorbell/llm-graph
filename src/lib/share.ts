import type { Family } from "./families.ts";
import { DEFAULT_PREFS, type Prefs } from "./prefs.ts";

// The view in the address bar, so copying the URL shares exactly what's on screen:
//   ?models=claude-opus-5.6,gpt-6.2-sol   these models ("none" for an empty chart)
//   ?models=all,-grok-4.7                 everything except these
//   ?pareto=1&scale=linear
//   ?view=scores                          the score ranking, which has no other settings
// Anything left at its default stays out of the URL.

/** Short readable name for each family, by id. Labs only appear when two of them use the same model name. */
export function familySlugs(families: Family[]): Map<string, string> {
  const short = (f: Family) => f.id.slice(f.creator.id.length + 1);
  const count = new Map<string, number>();
  for (const f of families) count.set(short(f), (count.get(short(f)) ?? 0) + 1);
  return new Map(
    families.map((f) => {
      const lab = f.creator.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      return [f.id, count.get(short(f)) === 1 ? short(f) : `${lab}-${short(f)}`];
    }),
  );
}

export function viewToSearch(prefs: Prefs, visible: Set<string>, slugs: Map<string, string>): string {
  if (prefs.view === "scores") return "?view=scores";
  const params: string[] = [];
  const custom = Object.keys(prefs.overrides).length > 0;
  if (prefs.base === "all") {
    const hidden = [...slugs].filter(([id]) => !visible.has(id)).map(([, slug]) => `-${slug}`);
    params.push(`models=${["all", ...hidden].join(",")}`);
  } else if (prefs.base === "none" || custom) {
    const shown = [...slugs].filter(([id]) => visible.has(id)).map(([, slug]) => slug);
    params.push(`models=${shown.join(",") || "none"}`);
  }
  if (prefs.pareto !== DEFAULT_PREFS.pareto) params.push(`pareto=${prefs.pareto ? 1 : 0}`);
  if (prefs.scale !== DEFAULT_PREFS.scale) params.push(`scale=${prefs.scale}`);
  return params.length > 0 ? `?${params.join("&")}` : "";
}

/** The view a link asks for, or null when it doesn't ask for one. */
export function searchToPrefs(search: string, slugs: Map<string, string>, saved = DEFAULT_PREFS): Prefs | null {
  const params = new URLSearchParams(search);
  // The ranking doesn't use the cost chart's settings, so your own stay as they were for when you switch back.
  if (params.get("view") === "scores") return { ...saved, view: "scores" };
  const models = parseModels(params.get("models"), slugs);
  const pareto = params.get("pareto");
  const scale = params.get("scale");
  if (!models && pareto === null && scale === null) return null;
  return {
    ...DEFAULT_PREFS,
    ...models,
    pareto: pareto === null ? DEFAULT_PREFS.pareto : pareto === "1",
    scale: scale === "linear" || scale === "log" ? scale : DEFAULT_PREFS.scale,
  };
}

function parseModels(value: string | null, slugs: Map<string, string>): Pick<Prefs, "base" | "overrides"> | null {
  if (!value) return null;
  const idBySlug = new Map([...slugs].map(([id, slug]) => [slug, id]));
  const tokens = value.toLowerCase().split(",");
  if (tokens[0] === "none") return { base: "none", overrides: {} };
  const all = tokens[0] === "all";
  // Models that have since left the index are skipped.
  const ids = (all ? tokens.slice(1).map((t) => t.replace(/^-/, "")) : tokens).flatMap((t) => idBySlug.get(t) ?? []);
  if (!all && ids.length === 0) return null;
  return { base: all ? "all" : "none", overrides: Object.fromEntries(ids.map((id) => [id, !all])) };
}
