import { EFFORT_LABEL, type Variant } from "../lib/families.ts";
import type { ScoredModel } from "../lib/types.ts";
import { formatCost, formatPrice, formatScore, formatWhole } from "../lib/format.ts";

const TIP_WIDTH = 236;

/** Beside the point when there's room, otherwise above or below it (narrow screens). */
function placement(p: { x: number; y: number }, width: number, height: number) {
  const vertical = Math.min(Math.max(p.y, 90), height - 90);
  if (p.x + 16 + TIP_WIDTH <= width) return { side: "right", x: p.x + 16, y: vertical };
  if (p.x - 16 - TIP_WIDTH >= 0) return { side: "left", x: p.x - 16 - TIP_WIDTH, y: vertical };
  const x = Math.min(Math.max(p.x - TIP_WIDTH / 2, 0), width - TIP_WIDTH);
  return p.y > height / 2 ? { side: "above", x, y: p.y - 16 } : { side: "below", x, y: p.y + 16 };
}

interface Props {
  name: string;
  variant: Variant<ScoredModel>;
  color?: string;
  /** What the tooltip points at, within a container of the given size. */
  point: { x: number; y: number };
  width: number;
  height: number;
}

export function Tooltip({ name, variant, color, point, width, height }: Props) {
  const tip = placement(point, width, height);
  return (
    <div className="tooltip" data-side={tip.side} style={{ transform: `translate(${tip.x}px, ${tip.y}px)` }} aria-hidden>
      <div className="tooltip-inner">
        <div className="tooltip-head">
          <span className="swatch" style={{ background: color }} />
          <div>
            <div className="tooltip-name">{name}</div>
            <div className="tooltip-sub">{variant.effort ? `${EFFORT_LABEL[variant.effort]} effort` : variant.creator.name}</div>
          </div>
        </div>
        <div className="tooltip-rows">
          <span className="value">{formatScore(variant.intelligence)}</span>
          <span className="key">Intelligence Index</span>
          {variant.costPerTask !== null && (
            <>
              <span className="value">{formatCost(variant.costPerTask)}</span>
              <span className="key">Cost per task</span>
            </>
          )}
          {variant.indexCost !== null && (
            <>
              <span className="value">{formatWhole(variant.indexCost)}</span>
              <span className="key">Full index run</span>
            </>
          )}
          {variant.priceInput !== null && variant.priceOutput !== null && (
            <>
              <span className="value">
                {formatPrice(variant.priceInput)} / {formatPrice(variant.priceOutput)}
              </span>
              <span className="key">Per 1M in / out</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
