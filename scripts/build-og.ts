// Draws the link preview image from the same data as the site: the default
// models on the log scale, at the 1200x630 size link previews use.

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { assignColors } from "../src/lib/colors.ts";
import { groupFamilies, topFamilies } from "../src/lib/families.ts";
import { formatLogTick } from "../src/lib/format.ts";
import { stackLabels } from "../src/lib/labels.ts";
import { hasCost, type Dataset } from "../src/lib/types.ts";

const DATA = resolve(import.meta.dirname, "../src/data/models.json");
const OUT = resolve(import.meta.dirname, "../public/og.png");
const FONTS = ["Geist-Medium.ttf", "Geist-SemiBold.ttf"].map((f) => resolve(import.meta.dirname, "fonts", f));

const WIDTH = 1200;
const HEIGHT = 630;
const plot = { left: 100, right: 850, top: 150, bottom: 540 };

const { models } = JSON.parse(readFileSync(DATA, "utf8")) as Dataset;
const families = groupFamilies(models.filter(hasCost));
const colors = assignColors(families);
const top = topFamilies(families, 10)
  .map((f) => ({ ...f, variants: f.variants.filter((v) => v.costPerTask > 0) }))
  .filter((f) => f.variants.length > 0);
if (top.length === 0) throw new Error("No models to draw");

const variants = top.flatMap((f) => f.variants);
const logs = variants.map((v) => Math.log10(v.costPerTask));
const scores = variants.map((v) => v.intelligence);
const x0 = Math.min(...logs) - 0.15;
const x1 = Math.max(...logs) + 0.15;
const y0 = Math.max(0, Math.min(...scores) - 4);
const y1 = Math.max(...scores) + 4;
const x = (cost: number) => plot.left + ((Math.log10(cost) - x0) / (x1 - x0)) * (plot.right - plot.left);
const y = (score: number) => plot.bottom - ((score - y0) / (y1 - y0)) * (plot.bottom - plot.top);

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const shorten = (s: string) => (s.length > 24 ? `${s.slice(0, 23)}…` : s);
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

const costTicks = range(Math.floor(x0), Math.ceil(x1))
  .map((e) => 10 ** e)
  .filter((c) => Math.log10(c) >= x0 && Math.log10(c) <= x1);
const scoreTicks = range(Math.ceil(y0 / 10), Math.floor(y1 / 10)).map((n) => n * 10);

const grid = [
  ...costTicks.map(
    (c) => `<path d="M${x(c)},${plot.top}V${plot.bottom}" stroke="#242427"/>
      <text x="${x(c)}" y="${plot.bottom + 34}" text-anchor="middle" class="tick">${formatLogTick(c)}</text>`,
  ),
  ...scoreTicks.map(
    (s) => `<path d="M${plot.left},${y(s)}H${plot.right}" stroke="#242427"/>
      <text x="${plot.left - 16}" y="${y(s) + 7}" text-anchor="end" class="tick">${s}</text>`,
  ),
];

const ends = top.map((f) => f.variants[f.variants.length - 1]);
const labelY = stackLabels(ends.map((v) => y(v.intelligence)), 36, plot.top, plot.bottom);
const series = top.map((f, i) => {
  const { stroke, label } = colors.get(f.id)!;
  const points = f.variants.map((v) => ({ x: x(v.costPerTask), y: y(v.intelligence) }));
  const end = points[points.length - 1];
  return `<path d="M${end.x},${end.y}H${plot.right + 6}L${plot.right + 30},${labelY[i]}h8" fill="none" stroke="${stroke}" stroke-opacity="0.3" stroke-width="1.5"/>
    <polyline points="${points.map((p) => `${p.x},${p.y}`).join(" ")}" fill="none" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
    ${points.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="7" fill="${stroke}" stroke="#0b0b0c" stroke-width="3"/>`).join("")}
    <text x="${plot.right + 46}" y="${labelY[i] + 8}" font-size="22" font-weight="600" fill="${label}">${escape(shorten(f.name))}</text>`;
});

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" font-family="Geist" font-weight="500">
  <style>.tick { font-size: 20px; fill: #8a8a85; }</style>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#0b0b0c"/>
  <text x="${plot.left}" y="84" font-size="50" font-weight="600" letter-spacing="-1.2" fill="#f2f2ef">Model Index</text>
  <text x="${plot.left}" y="122" font-size="23" fill="#b3b3ad">LLM intelligence score vs. average cost per task</text>
  ${grid.join("\n")}
  <rect x="${plot.left}" y="${plot.top}" width="${plot.right - plot.left}" height="${plot.bottom - plot.top}" fill="none" stroke="#303034"/>
  ${series.join("\n")}
</svg>`;

const png = new Resvg(svg, { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: "Geist" } }).render().asPng();
writeFileSync(OUT, png);
console.log(`wrote ${OUT} (${Math.round(png.length / 1024)} KB)`);
