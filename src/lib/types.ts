/** One model entry as written by scripts/fetch-data.ts. Every one has a score; not all have a cost. */
export interface ScoredModel {
  id: string;
  name: string;
  slug: string;
  creator: { id: string; name: string };
  releaseDate: string | null;
  /** Artificial Analysis Intelligence Index. */
  intelligence: number;
  /** Weighted-average USD cost to complete one Intelligence Index task. */
  costPerTask: number | null;
  /** USD cost to run the full Intelligence Index. */
  indexCost: number | null;
  priceInput: number | null;
  priceOutput: number | null;
}

/** A model that can go on the cost chart. */
export interface Model extends ScoredModel {
  costPerTask: number;
}

export const hasCost = (m: ScoredModel): m is Model => m.costPerTask !== null;

export interface Dataset {
  fetchedAt: string;
  indexVersion: number | null;
  models: ScoredModel[];
}
