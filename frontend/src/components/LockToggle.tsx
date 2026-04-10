import { isLocked } from "../lib/cssVars";
import type { LockedRef } from "../types";

type Props = {
  locked: LockedRef[];
  category: string;
  path: string;
  onToggle: (locked: boolean) => void;
  disabled?: boolean;
};

export function LockToggle({ locked, category, path, onToggle, disabled }: Props) {
  const active = isLocked(locked, category, path);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onToggle(!active)}
      title={active ? "Unlock — allow re-scrape to change this" : "Lock — keep on re-scrape"}
      className={`group relative flex h-9 w-9 items-center justify-center rounded-lg border transition-all duration-300 ${
        active
          ? "border-[color-mix(in_srgb,var(--app-accent)_55%,transparent)] bg-[color-mix(in_srgb,var(--app-accent)_18%,transparent)] shadow-[0_0_0_1px_color-mix(in_srgb,var(--app-accent)_35%,transparent)]"
          : "border-line/80 bg-panel/60 hover:border-line"
      } ${disabled ? "opacity-40" : ""}`}
    >
      <span
        className={`transition-transform duration-300 ${active ? "animate-lock-pop" : "group-hover:scale-105"}`}
      >
        {active ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden className="text-accent">
            <path
              d="M7 11V8a5 5 0 0 1 10 0v3"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.8" />
            <circle cx="12" cy="16" r="1.3" fill="currentColor" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden className="text-muted">
            <path
              d="M7 11V8a5 5 0 0 1 9.3-2.1"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        )}
      </span>
    </button>
  );
}
