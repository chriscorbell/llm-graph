import { useEffect, useState } from "react";
import { Check, Link } from "lucide-react";

/** Copies the address bar's URL, which always describes the current view. */
export function ShareButton() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      // No clipboard access, for example on a plain http address.
      window.prompt("Copy this link", window.location.href);
    }
  }

  return (
    <button
      type="button"
      className="pill share"
      data-copied={copied || undefined}
      onClick={copy}
      aria-label={copied ? "Link copied" : "Copy link to this view"}
      title="Copy link to this view"
    >
      <Link size={16} strokeWidth={2} aria-hidden />
      <Check size={16} strokeWidth={2.5} aria-hidden />
      <span className="sr-only" role="status">
        {copied && "Link copied"}
      </span>
    </button>
  );
}
