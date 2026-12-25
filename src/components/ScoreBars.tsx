import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { SeriesColor } from "../lib/colors.ts";
import type { Family } from "../lib/families.ts";
import { formatScore } from "../lib/format.ts";
import type { ScoredModel } from "../lib/types.ts";
import { CreatorMark } from "./CreatorMark.tsx";
import { Tooltip } from "./Tooltip.tsx";

interface Props {
  /** Highest score first. */
  families: Family<ScoredModel>[];
  colors: Map<string, SeriesColor>;
}

interface Hover {
  family: Family<ScoredModel>;
  point: { x: number; y: number };
  width: number;
  height: number;
}

/** Every scored model as a vertical bar, at its best effort level. Scrolls sideways when the bars don't fit. */
export function ScoreBars({ families, colors }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);

  const top = Math.max(10, Math.ceil((families[0]?.best.intelligence ?? 0) / 10) * 10);
  const ticks = Array.from({ length: top / 10 + 1 }, (_, i) => i * 10);

  function onPointerEnter(e: PointerEvent<HTMLLIElement>, family: Family<ScoredModel>) {
    const wrap = wrapRef.current!.getBoundingClientRect();
    const bar = e.currentTarget.querySelector(".bar-fill")!.getBoundingClientRect();
    setHover({
      family,
      point: { x: bar.left + bar.width / 2 - wrap.left, y: bar.top - wrap.top },
      width: wrap.width,
      height: wrap.height,
    });
  }

  return (
    <div className="bars-wrap" ref={wrapRef}>
      <p className="bars-title">
        Intelligence score <span className="axis-note">(multi-benchmark aggregation)</span>
      </p>
      {/* Focusable so the keyboard can scroll it. */}
      <div className="bars-scroll" tabIndex={0} role="region" aria-label="Models ranked by Intelligence Index" onScroll={() => setHover(null)}>
        <div className="bars-content">
          <div className="bars-grid" aria-hidden>
            {ticks.map((t) => (
              <div key={t} style={{ bottom: `${(t / top) * 100}%` }}>
                <span>{t}</span>
              </div>
            ))}
          </div>
          <ol className="bars" data-focus={hover ? "" : undefined}>
            {families.map((f, i) => (
              <li
                key={f.id}
                className={`bar-item${f.superseded ? " superseded" : ""}${hover?.family.id === f.id ? " is-focus" : ""}`}
                style={{ "--c": colors.get(f.id)?.creatorSwatch, "--i": i } as CSSProperties}
                onPointerEnter={(e) => onPointerEnter(e, f)}
                onPointerLeave={(e) => e.pointerType !== "touch" && setHover(null)}
              >
                <div className="bar-plot">
                  <span className="bar-score">{formatScore(f.best.intelligence)}</span>
                  <span className="bar-fill" style={{ height: `${(f.best.intelligence / top) * 100}%` }} />
                </div>
                <div className="bar-foot">
                  <CreatorMark name={f.creator.name} color={colors.get(f.id)?.creatorSwatch ?? "var(--text)"} size={14} />
                  <span className="bar-name">{f.name}</span>
                  {f.superseded && <span className="sr-only">(older model)</span>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {hover && (
        <Tooltip
          name={hover.family.name}
          variant={hover.family.best}
          color={colors.get(hover.family.id)?.creatorSwatch}
          point={hover.point}
          width={hover.width}
          height={hover.height}
        />
      )}
    </div>
  );
}
