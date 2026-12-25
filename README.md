# LLM Graph

**Live at [models.chriscorbell.com](https://models.chriscorbell.com)**

A single-page chart of LLMs by [Artificial Analysis](https://artificialanalysis.ai/) Intelligence Index against cost per task. Each line is one model and each dot on it is a reasoning effort level. The 10 highest-scoring current models show by default, one per product line, leaving out ones that have a newer version. Use the model menu to show or hide others. **Scores** switches to a bar chart that ranks every model with a score, including ones with no cost data. **Pareto** traces the best score at each cost across every model, shown or not. The address bar always holds the current view, so a copied link opens the same models and settings.

## How data gets in

There is no backend. `pnpm build` runs `scripts/fetch-data.ts`, which pulls every model from the Artificial Analysis free API, and the build bakes that data into the site. A small Cloudflare Worker triggers a fresh Pages build every 4 hours, so new models show up without code changes.

Grouping is automatic. Effort variants like `GPT-6 Astra (xhigh)` merge into one line, and a model is drawn dashed when a newer version of the same product line exists. See `src/lib/families.ts`.

The free API allows 100 requests a day and a full fetch takes about 4 of them, so the schedule stays well under the limit.

If a fetch returns no models, or far fewer than the live site has, the build fails and the live site keeps its current data. Set `ALLOW_DATA_DROP=1` for a build to publish the smaller set anyway. A drop that comes with a new index version only logs a warning.

Each build also draws the link preview image, `og.png`, from the same data (`scripts/build-og.ts`).

## Local development

Requires Node 24 and pnpm.

```sh
echo "AA_KEY=your-artificial-analysis-key" > .env
pnpm install
pnpm dev
```

`pnpm dev` and `pnpm build` fetch data first and reuse it for 6 hours locally. Run `pnpm fetch-data --force` to refresh it sooner.

Without a key, both `pnpm dev` and `pnpm build` use the snapshot in `src/data/models.sample.json`. CI checks types, runs the tests and builds against that snapshot.

## Deployment

Cloudflare Pages builds the site from this repo through its GitHub integration: pushes to `main` go to production at models.chriscorbell.com (also llm-graph.pages.dev) and other branches get preview URLs.

Pages build settings:

| Setting | Value |
| --- | --- |
| Build command | `pnpm build` |
| Output directory | `dist` |
| `PNPM_VERSION` | `11.25.0` |
| `AA_KEY` (encrypted) | Artificial Analysis API key |

The refresh Worker lives in `workers/refresh` and posts to a Pages deploy hook. Deploy it with Wrangler:

```sh
cd workers/refresh
pnpm dlx wrangler deploy
pnpm dlx wrangler secret put DEPLOY_HOOK   # the deploy hook URL
```

`.github/workflows/refresh.yml` is the daily backup. It triggers a build too, and fails if the live data is more than 12 hours old. It needs the hook URL in the `CF_DEPLOY_HOOK` repository secret. `.github/workflows/ci.yml` runs the checks on pushes and pull requests.
