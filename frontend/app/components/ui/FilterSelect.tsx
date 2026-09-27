"use client";

import { ChevronDown } from "lucide-react";
import { forwardRef } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  label?: string;
  id?: string;
  name?: string;
  isActive?: boolean;
  className?: string;
}

export const FilterSelect = forwardRef<HTMLSelectElement, FilterSelectProps>(
  function FilterSelect(
    { value, onChange, options, ariaLabel, label, id, name = "filter-select", isActive, className = "" },
    ref
  ) {
    const selectId = id ?? name;
    const isFiltered = isActive !== undefined ? isActive : (options.length > 0 && value !== options[0].value);

    return (
      <div className={`relative inline-block ${className}`}>
        {label ? (
          <label htmlFor={selectId} className="block text-xs font-extrabold uppercase tracking-wider text-blue-ink dark:text-slate-200 mb-1.5">
            {label}
          </label>
        ) : null}
        <select
          ref={ref}
          id={selectId}
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={ariaLabel}
          className={`appearance-none bg-white dark:bg-panel border text-xs sm:text-[13px] font-bold pl-4 sm:pl-4.5 pr-9 py-2 sm:py-2.5 rounded-full cursor-pointer hover:border-sky/60 transition-all duration-150 ease-out focus:outline-none focus:ring-4 focus:ring-sky/15 shadow-2xs ${
            isFiltered
              ? "border-sky-deep dark:border-sky-bright text-sky-deep dark:text-sky-bright bg-sitomo/30 dark:bg-sky-950/40 ring-2 ring-sky-deep/15"
              : "border-sky/25 dark:border-white/10 text-blue-ink dark:text-white"
          }`}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-white dark:bg-[#161F28] text-blue-ink dark:text-white">
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className={`w-3.5 h-3.5 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
            isFiltered ? "text-sky-deep dark:text-sky-bright" : "text-sky-deep/70 dark:text-slate-400"
          }`}
          aria-hidden="true"
        />
      </div>
    );
  }
);