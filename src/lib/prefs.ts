export type ScaleMode = "linear" | "log";

/** "cost" plots score against cost; "scores" ranks every model by score alone. */
export type View = "cost" | "scores";

export interface Prefs {
  view: View;
  scale: ScaleMode;
  /** Trace the Pareto frontier. */
  pareto: boolean;
  /** "top" shows the highest-scoring current models by default; "all" and "none" start from everything or nothing. */
  base: "top" | "all" | "none";
  /** Explicit show/hide choices layered on top of the base, so new top models still appear. */
  overrides: Record<string, boolean>;
}

export const DEFAULT_PREFS: Prefs = { view: "cost", scale: "log", pareto: false, base: "top", overrides: {} };

/** Only what differs from the defaults is saved, so a changed default reaches returning visitors. */
export function serializePrefs(prefs: Prefs): string {
  const out: Partial<Prefs> = {};
  if (prefs.view !== DEFAULT_PREFS.view) out.view = prefs.view;
  if (prefs.scale !== DEFAULT_PREFS.scale) out.scale = prefs.scale;
  if (prefs.pareto !== DEFAULT_PREFS.pareto) out.pareto = prefs.pareto;
  if (prefs.base !== DEFAULT_PREFS.base) out.base = prefs.base;
  if (Object.keys(prefs.overrides).length > 0) out.overrides = prefs.overrides;
  return JSON.stringify(out);
}

/** Reads saved prefs, dropping anything that isn't a value the app knows. */
export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return DEFAULT_PREFS;
  let saved: Record<string, unknown>;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return DEFAULT_PREFS;
    saved = value as Record<string, unknown>;
  } catch {
    return DEFAULT_PREFS;
  }
  const { view, scale, pareto, base, overrides } = saved;
  return {
    view: view === "cost" || view === "scores" ? view : DEFAULT_PREFS.view,
    scale: scale === "linear" || scale === "log" ? scale : DEFAULT_PREFS.scale,
    pareto: typeof pareto === "boolean" ? pareto : DEFAULT_PREFS.pareto,
    base: base === "top" || base === "all" || base === "none" ? base : DEFAULT_PREFS.base,
    overrides:
      typeof overrides === "object" && overrides !== null
        ? Object.fromEntries(Object.entries(overrides).filter((e): e is [string, boolean] => typeof e[1] === "boolean"))
        : {},
  };
}

const KEY = "llm-graph:prefs:v2";
/** The first version always saved the scale, chosen or not, so its scale is dropped. */
const OLD_KEY = "llm-graph:prefs";

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== null) return parsePrefs(raw);
    return { ...parsePrefs(localStorage.getItem(OLD_KEY)), scale: DEFAULT_PREFS.scale };
  } catch {
    return DEFAULT_PREFS; // storage unavailable
  }
}

export function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(KEY, serializePrefs(prefs));
    localStorage.removeItem(OLD_KEY);
  } catch {
    // storage unavailable
  }
}
