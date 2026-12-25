import { hasCost, type Dataset, type ScoredModel } from "../src/lib/types.ts";

/** Summary published at /status.json. */
export interface DataStatus {
  fetchedAt: string;
  indexVersion: number | null;
  /** Models with both a score and a cost. */
  models: number;
  /** Models with a score. Missing from sites published before the score view. */
  scored?: number;
}

/** A new dataset smaller than this share of the live one is treated as broken. */
const MIN_SHARE = 0.7;
/** The chart still works without these, but every model losing one means the API changed. */
const OPTIONAL: (keyof ScoredModel)[] = ["releaseDate", "indexCost", "priceInput", "priceOutput"];

export const summarize = (d: Dataset): DataStatus => ({
  fetchedAt: d.fetchedAt,
  indexVersion: d.indexVersion,
  models: d.models.filter(hasCost).length,
  scored: d.models.length,
});

/** Compares new data against what's live, so a broken API response never replaces a good chart. */
export function checkDataset(next: Dataset, live: DataStatus | null): { errors: string[]; warnings: string[] } {
  const now = summarize(next);
  if (now.models === 0) return { errors: ["no plottable models in the API response"], warnings: [] };
  const errors: string[] = [];
  const warnings: string[] = [];
  for (const [key, label] of [["models", "models with a cost"], ["scored", "models with a score"]] as const) {
    const [count, before] = [now[key] ?? 0, live?.[key] ?? 0];
    if (!live || count >= before * MIN_SHARE) continue;
    const drop = `${count} ${label}, down from ${before} on the live site`;
    // A new index version starts with fewer models scored, so that drop is expected.
    if (next.indexVersion === live.indexVersion) errors.push(drop);
    else warnings.push(`${drop} (index version ${live.indexVersion} -> ${next.indexVersion})`);
  }
  for (const field of OPTIONAL) {
    if (next.models.every((m) => m[field] === null)) warnings.push(`no model has a value for ${field}`);
  }
  return { errors, warnings };
}
