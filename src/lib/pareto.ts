interface Scored {
  costPerTask: number;
  intelligence: number;
}

/**
 * Points that no other point beats on both cost and score, cheapest first. Models listed at $0
 * are free for now rather than cheap to run, so they don't count.
 */
export function paretoFrontier<T extends Scored>(points: T[]): T[] {
  const sorted = points.filter((p) => p.costPerTask > 0).sort((a, b) => a.costPerTask - b.costPerTask || b.intelligence - a.intelligence);
  const frontier: T[] = [];
  for (const p of sorted) {
    if (frontier.length === 0 || p.intelligence > frontier[frontier.length - 1].intelligence) frontier.push(p);
  }
  return frontier;
}
