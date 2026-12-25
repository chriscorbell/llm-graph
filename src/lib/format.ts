export function formatCost(v: number): string {
  if (v === 0) return "$0";
  if (v >= 1) return `$${v.toFixed(2)}`;
  if (v >= 0.01) return `$${v.toFixed(3)}`;
  return `$${v.toFixed(4)}`;
}

export function formatPrice(v: number): string {
  return `$${Number(v.toFixed(2))}`;
}

/** Artificial Analysis publishes scores as whole numbers; decimals show only if they come back. */
export function formatScore(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

export function formatWhole(v: number): string {
  return `$${Math.round(v).toLocaleString("en-US")}`;
}

/** Axis tick label: two decimals, more only when ticks are finer than a cent. */
export function formatTick(v: number, step: number): string {
  const decimals = step >= 1 ? 2 : Math.min(4, Math.max(2, Math.ceil(-Math.log10(step) - 1e-9)));
  return `$${v.toFixed(decimals)}`;
}

export function formatLogTick(v: number): string {
  if (v === 0) return "$0";
  const decimals = v >= 1 ? 2 : Math.max(2, Math.ceil(-Math.log10(v) - 1e-9));
  return `$${v.toFixed(decimals)}`;
}

/** Date and time in the visitor's own time zone, e.g. "Sep 23, 2026, 5:05 PM EDT". */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
