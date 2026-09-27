"use client";

import { Search, X } from "lucide-react";
import { forwardRef } from "react";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  label?: string;
  id?: string;
  name?: string;
  size?: "sm" | "lg";
  variant?: "pill" | "rounded";
  className?: string;
  autoComplete?: string;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(
    {
      value,
      onChange,
      placeholder,
      ariaLabel,
      label,
      id,
      name = "search",
      size = "lg",
      variant = "pill",
      className = "",
      autoComplete = "off",
    },
    ref
  ) {
    const inputId = id ?? name;
    const rounded = variant === "pill" ? "rounded-full" : "rounded-xl";

    return (
      <div className={`relative w-full ${className}`}>
        {label ? (
          <label
            htmlFor={inputId}
            className="block text-xs font-extrabold uppercase tracking-wider text-blue-ink dark:text-slate-200 mb-1.5"
          >
            {label}
          </label>
        ) : null}
        <div className="relative">
          <span className="absolute inset-y-0 left-0 pl-4 sm:pl-4.5 flex items-center pointer-events-none">
            <Search className={`${size === "lg" ? "w-4.5 h-4.5" : "w-4 h-4"} text-sky-deep dark:text-sky-bright`} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <input
            ref={ref}
            id={inputId}
            name={name}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={ariaLabel ?? label}
            spellCheck={false}
            autoComplete={autoComplete}
            className={`w-full ${size === "lg" ? "pl-12 pr-11 py-3.5 text-sm sm:text-base" : "pl-11 pr-10 py-2.5 text-xs sm:text-sm"} ${rounded} bg-white dark:bg-panel border border-sky/25 dark:border-white/10 text-blue-ink dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-4 focus:ring-sky/15 focus:border-sky-deep dark:focus:border-sky-bright shadow-xs hover:border-sky/50 transition-all duration-150 ease-out font-medium [&::-webkit-search-cancel-button]:hidden`}
          />
          {value ? (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Clear search"
              className="absolute inset-y-0 right-0 pr-3 sm:pr-3.5 flex items-center text-gray-soft hover:text-blue-ink dark:hover:text-white transition-colors cursor-pointer group"
            >
              <span className="w-6 h-6 rounded-full flex items-center justify-center group-hover:bg-sitomo/60 dark:group-hover:bg-white/10 transition-colors">
                <X className={`${size === "lg" ? "w-3.5 h-3.5" : "w-3 h-3"} stroke-[2.5]`} aria-hidden="true" />
              </span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }
);