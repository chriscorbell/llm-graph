import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import data from "./data/models.json";
import type { Dataset } from "./lib/types.ts";
import { EFFORT_LABEL, groupFamilies, topFamilies } from "./lib/families.ts";
import { assignColors } from "./lib/colors.ts";
import { paretoFrontier } from "./lib/pareto.ts";
import { formatCost, formatDateTime, formatScore } from "./lib/format.ts";
import { loadPrefs, savePrefs, type Prefs } from "./lib/prefs.ts";
import { familySlugs, searchToPrefs, viewToSearch } from "./lib/share.ts";
import { Chart } from "./components/Chart.tsx";
import { ModelPicker } from "./components/ModelPicker.tsx";
import { ModelPanel, type ModelSelection } from "./components/ModelPanel.tsx";
import { ScaleToggle } from "./components/ScaleToggle.tsx";
import { ParetoToggle } from "./components/ParetoToggle.tsx";
import { ShareButton } from "./components/ShareButton.tsx";

const DEFAULT_COUNT = 10;

const dataset = data as Dataset;

export default function App() {
  const families = useMemo(() => groupFamilies(dataset.models), []);
  const colors = useMemo(() => assignColors(families), [families]);
  const topIds = useMemo(() => new Set(topFamilies(families, DEFAULT_COUNT).map((f) => f.id)), [families]);

  const slugs = useMemo(() => familySlugs(families), [families]);

  const isDefault = useCallback(
    (id: string, base: Prefs["base"]) => base === "all" || (base === "top" && topIds.has(id)),
    [topIds],
  );

  const visibleFor = useCallback(
    (p: Prefs) => new Set(families.filter((f) => p.overrides[f.id] ?? isDefault(f.id, p.base)).map((f) => f.id)),
    [families, isDefault],
  );

  const [initial] = useState(() => {
    const saved = loadPrefs();
    const linked = searchToPrefs(window.location.search, slugs);
    if (!linked) return { prefs: saved, linked: false };
    // Reloading your own view puts it in the URL too. The saved version is better then, since it can still pick up new top models.
    const same = viewToSearch(linked, visibleFor(linked), slugs) === viewToSearch(saved, visibleFor(saved), slugs);
    return same ? { prefs: saved, linked: false } : { prefs: linked, linked: true };
  });
  const [prefs, setPrefs] = useState(initial.prefs);
  const [highlight, setHighlight] = useState<string | null>(null);

  // Opening someone's link doesn't replace your own saved view until you change something.
  const untouchedLink = useRef(initial.linked ? initial.prefs : null);
  useEffect(() => {
    if (prefs !== untouchedLink.current) savePrefs(prefs);
  }, [prefs]);

  const visibleIds = useMemo(() => visibleFor(prefs), [visibleFor, prefs]);
  useEffect(() => {
    const { pathname, hash } = window.location;
    window.history.replaceState(window.history.state, "", pathname + viewToSearch(prefs, visibleIds, slugs) + hash);
  }, [prefs, visibleIds, slugs]);

  const visible = useMemo(() => families.filter((f) => visibleIds.has(f.id)), [families, visibleIds]);
  // Drawn from every model, not just the shown ones, so it really is the best score at each cost.
  const showFrontier = prefs.pareto && visible.length > 0;
  const frontier = useMemo(
    () => (showFrontier ? paretoFrontier(families.flatMap((f) => f.variants)) : []),
    [families, showFrontier],
  );
  const frontierIds = new Set(frontier.map((v) => v.id));
  const onFrontier = families.filter((f) => f.variants.some((v) => frontierIds.has(v.id)));
  const frontierFamilies = showFrontier ? new Set(onFrontier.map((f) => f.id)) : null;
  /** On the frontier but not selected: only their frontier dots are drawn. */
  const frontierOnly = onFrontier.filter((f) => !visibleIds.has(f.id));

  const toggle = useCallback(
    (id: string) =>
      setPrefs((p) => {
        const next = !(p.overrides[id] ?? isDefault(id, p.base));
        const overrides = { ...p.overrides };
        if (next === isDefault(id, p.base)) delete overrides[id];
        else overrides[id] = next;
        return { ...p, overrides };
      }),
    [isDefault],
  );
  const reset = useCallback(() => setPrefs((p) => ({ ...p, base: "top", overrides: {} })), []);
  const clear = useCallback(() => setPrefs((p) => ({ ...p, base: "none", overrides: {} })), []);
  const selectAll = useCallback(() => setPrefs((p) => ({ ...p, base: "all", overrides: {} })), []);

  const selection: ModelSelection = {
    families,
    colors,
    visible: visibleIds,
    defaultCount: DEFAULT_COUNT,
    isDefault: prefs.base === "top" && Object.keys(prefs.overrides).length === 0,
    onToggle: toggle,
    onReset: reset,
    onClear: clear,
    onSelectAll: selectAll,
    onHighlight: setHighlight,
    frontierFamilies,
  };

  return (
    <div className="app">
      <main className="page">
        <header className="bar">
          <h1>Model Index</h1>
          <div className="controls">
            <ModelPicker {...selection} />
            <ParetoToggle value={prefs.pareto} onChange={(pareto) => setPrefs((p) => ({ ...p, pareto }))} />
            <ScaleToggle value={prefs.scale} onChange={(scale) => setPrefs((p) => ({ ...p, scale }))} />
            <ShareButton />
          </div>
        </header>

        <Chart
          families={visible}
          colors={colors}
          scale={prefs.scale}
          frontier={frontier}
          frontierFamilies={frontierFamilies}
          frontierOnly={frontierOnly}
          highlight={highlight}
          onReset={reset}
        />

        <footer className="foot">
          <p>
            Each dot is a specific reasoning effort level. Dashed lines represent older models.
            {showFrontier && " The white dashed line is the best score at each cost."}
            {frontierOnly.length > 0 && " Hollow dots are unselected models."}
          </p>
          <p>
            Data from{" "}
            <a href="https://artificialanalysis.ai/" target="_blank" rel="noreferrer">
              Artificial Analysis
            </a>
            , updated {formatDateTime(dataset.fetchedAt)}
          </p>
        </footer>

        {/* Tables ignore width/height/overflow, so the visually-hidden wrapper does the clipping. */}
        <div className="sr-only">
          <table>
            <caption>
              Selected models by reasoning effort{showFrontier && ", plus unselected ones on the Pareto frontier"}
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Effort</th>
                <th scope="col">Intelligence Index</th>
                <th scope="col">Cost per task</th>
                {showFrontier && <th scope="col">On Pareto frontier</th>}
              </tr>
            </thead>
            <tbody>
              {[...visible, ...frontierOnly].flatMap((f) =>
                f.variants.filter((v) => visibleIds.has(f.id) || frontierIds.has(v.id)).map((v) => (
                  <tr key={v.id}>
                    <th scope="row">{f.name}</th>
                    <td>{v.effort ? EFFORT_LABEL[v.effort] : "Default"}</td>
                    <td>{formatScore(v.intelligence)}</td>
                    <td>{formatCost(v.costPerTask)}</td>
                    {showFrontier && <td>{frontierIds.has(v.id) ? "Yes" : "No"}</td>}
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </main>

      <aside className="sidebar" aria-label="Models">
        <div className="sidebar-head">
          <h2>Models</h2>
          <span className="sidebar-count">
            {visibleIds.size} of {families.length}
          </span>
        </div>
        <ModelPanel {...selection} shortcut />
      </aside>
    </div>
  );
}
