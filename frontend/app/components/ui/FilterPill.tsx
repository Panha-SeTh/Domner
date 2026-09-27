"use client";

interface FilterPillProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  className?: string;
  count?: number;
  title?: string;
}

export function FilterPill({ label, selected, onClick, className = "", count, title }: FilterPillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      title={title}
      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all duration-150 ease-out cursor-pointer select-none ${
        selected
          ? "bg-sky-deep dark:bg-sky-bright text-white dark:text-slate-900 shadow-xs ring-2 ring-sky-deep/20 dark:ring-sky-bright/30"
          : "bg-white dark:bg-panel text-blue-ink dark:text-slate-200 border border-sky/25 dark:border-white/10 hover:border-sky/60 hover:bg-sitomo/30 dark:hover:bg-white/5 hover:-translate-y-0.5 active:scale-95"
      } ${className}`}
    >
      {label}
      {typeof count === "number" ? (
        <span
          className={`inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full text-[10px] font-extrabold leading-none ${
            selected ? "bg-white/20 text-white" : "bg-sitomo text-sky-deep"
          }`}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}