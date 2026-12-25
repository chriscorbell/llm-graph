interface Props<T extends string> {
  label: string;
  options: readonly [{ value: T; label: string }, { value: T; label: string }];
  value: T;
  onChange: (v: T) => void;
}

/** Two-way switch with a sliding thumb. */
export function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <div className="pill segmented" role="radiogroup" aria-label={label} data-second={value === options[1].value || undefined}>
      <span className="segmented-thumb" aria-hidden />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              onChange(options[value === options[0].value ? 1 : 0].value);
              (e.currentTarget.parentElement?.querySelector(`[aria-checked="false"]`) as HTMLElement | null)?.focus();
            }
          }}
          tabIndex={value === o.value ? 0 : -1}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
