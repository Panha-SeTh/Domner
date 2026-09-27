"use client";

import { X, RotateCcw } from "lucide-react";

export interface ActiveChip {
  id: string;
  label?: string;
  value: string;
  onRemove: () => void;
}

interface ActiveFilterChipsProps {
  chips: ActiveChip[];
  totalResults?: number;
  resultsLabel?: string;
  onClearAll: () => void;
  clearAllLabel?: string;
  className?: string;
}

export function ActiveFilterChips({
  chips,
  totalResults,
  resultsLabel,
  onClearAll,
  clearAllLabel = "Clear all",
  className = "",
}: ActiveFilterChipsProps) {
  if (chips.length === 0 && totalResults === undefined) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 pt-2 pb-1 animate-in fade-in duration-200 ${className}`}
      aria-live="polite"
    >
      {/* Left: Total matching count & Active Tags */}
      <div className="flex flex-wrap items-center gap-2">
        {totalResults !== undefined && (
          <span className="text-xs sm:text-sm font-extrabold text-blue-ink dark:text-slate-200 mr-1 shrink-0">
            {resultsLabel ? resultsLabel : `${totalResults} found`}
          </span>
        )}

        {chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={chip.onRemove}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-panel border border-sky/30 dark:border-white/15 text-blue-ink dark:text-slate-200 shadow-2xs hover:border-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 transition-all duration-150 cursor-pointer group active:scale-95 select-none"
            title={`Remove ${chip.label ? `${chip.label}: ` : ""}${chip.value}`}
            aria-label={`Remove filter ${chip.label ? `${chip.label}: ` : ""}${chip.value}`}
          >
            {chip.label && (
              <span className="text-gray-soft dark:text-slate-400 font-semibold">{chip.label}:</span>
            )}
            <span className="text-sky-deep dark:text-sky-bright font-extrabold group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
              {chip.value}
            </span>
            <span className="w-3.5 h-3.5 rounded-full flex items-center justify-center text-gray-400 group-hover:text-rose-600 dark:group-hover:text-rose-400 ml-0.5">
              <X className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
            </span>
          </button>
        ))}
      </div>

      {/* Right: Clear All Action */}
      {chips.length > 0 && (
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-soft hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer py-1 px-1.5 rounded-md hover:bg-rose-50/50 dark:hover:bg-rose-950/20 active:scale-95"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>{clearAllLabel}</span>
        </button>
      )}
    </div>
  );
}
