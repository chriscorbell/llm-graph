// Pulls every LLM from the Artificial Analysis free API and writes the slim
// dataset the app bundles. The free tier allows 100 requests/day and the full
// list spans several pages, so local runs reuse a recent file unless --force.
// --sample uses the committed sample instead, for CI and for working without a key.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { hasCost, type Dataset, type ScoredModel } from "../src/lib/types.ts";
import { checkDataset, summarize, type DataStatus } from "./check-data.ts";

const API = "https://artificialanalysis.ai/api/v2/language/models/free";
const LIVE_STATUS = "https://models.chriscorbell.com/status.json";
const OUT = resolve(import.meta.dirname, "../src/data/models.json");
const SAMPLE = resolve(import.meta.dirname, "../src/data/models.sample.json");
/** Published with the site, so the next build and the freshness check can see what's live. */
const STATUS = resolve(import.meta.dirname, "../public/status.json");
const MAX_AGE_MS = 6 * 60 * 60 * 1000;
const MAX_PAGES = 20;

interface RawModel {
  id: string;
  name: string;
  slug: string;
  release_date?: string | null;
  model_creator: { id: string; name: string };
  evaluations?: { artificial_analysis_intelligence_index?: number | null };
  artificial_analysis_intelligence_index_cost?: {
    total_cost?: number | null;
    cost_per_task?: { total_cost?: number | null } | null;
  } | null;
  pricing?: {
    price_1m_input_tokens?: number | null;
    price_1m_output_tokens?: number | null;
  } | null;
}

interface RawPage {
  intelligence_index_version?: number;
  pagination?: { page: number; total_pages: number; has_more: boolean };
  data: RawModel[];
}

const force = process.argv.includes("--force") || !!process.env.CI;

function useSample() {
  copyFileSync(SAMPLE, OUT);
  console.log("using the committed sample data");
  process.exit(0);
}

if (process.argv.includes("--sample")) useSample();

if (!force && existsSync(OUT)) {
  // Age comes from the data, not the file, so a copied sample never counts as fresh.
  const { fetchedAt } = JSON.parse(readFileSync(OUT, "utf8")) as Dataset;
  if (Date.now() - Date.parse(fetchedAt) < MAX_AGE_MS) {
    console.log("models.json is fresh, skipping fetch (use --force to refetch)");
    process.exit(0);
  }
}

const key = process.env.AA_KEY;
if (!key) {
  if (process.env.CI) {
    console.error("AA_KEY is not set in the build environment.");
    process.exit(1);
  }
  console.warn("AA_KEY not set, so the data may be old. Add it to .env for current data.");
  if (existsSync(OUT)) process.exit(0);
  useSample();
}

async function fetchPage(page: number): Promise<RawPage> {
  const res = await fetch(`${API}?page=${page}`, { headers: { "x-api-key": key! } });
  const remaining = res.headers.get("x-ratelimit-remaining");
  if (!res.ok) {
    const reset = res.headers.get("x-ratelimit-reset");
    const hint = res.status === 429 && reset ? ` (resets ${new Date(Number(reset) * 1000).toISOString()})` : "";
    throw new Error(`Artificial Analysis API returned ${res.status} for page ${page}${hint}`);
  }
  console.log(`page ${page} ok, ${remaining ?? "?"} requests left today`);
  return (await res.json()) as RawPage;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function slim(m: RawModel): ScoredModel | null {
  const intelligence = num(m.evaluations?.artificial_analysis_intelligence_index);
  const cost = m.artificial_analysis_intelligence_index_cost;
  const costPerTask = num(cost?.cost_per_task?.total_cost);
  if (intelligence === null) return null;
  return {
    id: m.id,
    name: m.name.trim(),
    slug: m.slug,
    creator: { id: m.model_creator.id, name: m.model_creator.name },
    releaseDate: m.release_date ?? null,
    intelligence,
    costPerTask: costPerTask !== null && costPerTask >= 0 ? costPerTask : null,
    indexCost: num(cost?.total_cost),
    priceInput: num(m.pricing?.price_1m_input_tokens),
    priceOutput: num(m.pricing?.price_1m_output_tokens),
  };
}

/** What the live site was built from, or null when it can't be read. */
async function liveStatus(): Promise<DataStatus | null> {
  try {
    const res = await fetch(LIVE_STATUS, { signal: AbortSignal.timeout(10_000) });
    const status = (await res.json()) as DataStatus;
    return typeof status.models === "number" ? status : null;
  } catch {
    return null;
  }
}

const first = await fetchPage(1);
const pages = [first];
const total = Math.min(first.pagination?.total_pages ?? 1, MAX_PAGES);
for (let p = 2; p <= total; p++) pages.push(await fetchPage(p));

const raw = pages.flatMap((p) => p.data);
const models = raw.map(slim).filter((m) => m !== null);

const dataset: Dataset = {
  fetchedAt: new Date().toISOString(),
  indexVersion: first.intelligence_index_version ?? null,
  models,
};

const live = await liveStatus();
if (!live) console.warn("couldn't read the live site's status.json, skipping the comparison with it");
const { errors, warnings } = checkDataset(dataset, live);
for (const w of warnings) console.warn(`warning: ${w}`);
if (errors.length > 0) {
  for (const e of errors) console.error(`error: ${e}`);
  if (!process.env.ALLOW_DATA_DROP) {
    console.error("Stopping so the live site keeps its current data. Set ALLOW_DATA_DROP=1 to publish anyway.");
    process.exit(1);
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(dataset));
writeFileSync(STATUS, JSON.stringify(summarize(dataset)));
console.log(`wrote ${models.length} of ${raw.length} models to ${OUT}, ${models.filter(hasCost).length} of them with a cost`);
