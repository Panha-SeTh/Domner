"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, BookOpen, Check, X } from "lucide-react";
import { Link, usePathname, useRouter } from "@/src/i18n";
import {
  ActiveFilterChips,
  type ActiveChip,
  Button,
  EmptyState,
  Pagination,
  SearchInput,
} from "@/app/components/ui";
import {
  CATEGORIES,
  applyMajorTranslations,
  applyMajorCategoriesTranslations,
  type MajorTranslations,
} from "@/app/data/majors";
import enMajors from "@/app/data-translations/en/majors.json";
import kmMajors from "@/app/data-translations/km/majors.json";
import Footer from "@/app/components/Footer";
import MajorCard from "@/app/components/MajorCard";

const ITEMS_PER_PAGE = 8;

function MajorsInner() {
  const t = useTranslations("majors");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const majorsData = locale === "km" ? kmMajors : enMajors;

  const majors = useMemo(
    () =>
      applyMajorTranslations(
        (majorsData.items ?? {}) as Record<string, MajorTranslations>
      ),
    [majorsData]
  );

  const categories = useMemo(() => {
    const translated = applyMajorCategoriesTranslations(
      majorsData as { categories?: { id: string; name: string }[] }
    );
    return CATEGORIES.map((cat) => ({
      ...cat,
      name: translated.find((tc) => tc.id === cat.id)?.name ?? cat.name,
    }));
  }, [majorsData]);

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const searchQuery = searchParams.get("q") ?? "";
  const selectedCategory = searchParams.get("category");
  const currentPage = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);

  const updateUrl = (patch: { q?: string | null; category?: string | null; page?: number }) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (key === "page") {
        if (value === 1) params.delete(key);
        else params.set(key, String(value));
      } else if (value) {
        params.set(key, value as string);
      } else {
        params.delete(key);
      }
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const onFilterChange = (patch: { q?: string | null; category?: string | null }) =>
    updateUrl({ ...patch, page: 1 });

  const filteredMajors = useMemo(() => {
    return majors.filter((major) => {
      const matchesCategory = selectedCategory
        ? major.category === selectedCategory
        : true;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        q === "" ||
        major.name.toLowerCase().includes(q) ||
        major.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        major.skillsDeveloped.some((skill) => skill.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });
  }, [searchQuery, selectedCategory, majors]);

  const totalPages = Math.max(1, Math.ceil(filteredMajors.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMajors = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredMajors.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredMajors, safePage]);

  const activeChips = useMemo(() => {
    const chips: ActiveChip[] = [];
    if (searchQuery.trim()) {
      chips.push({
        id: "search",
        value: `"${searchQuery.trim()}"`,
        onRemove: () => onFilterChange({ q: null, category: selectedCategory }),
      });
    }
    if (selectedCategory) {
      const categoryName = categories.find((c) => c.id === selectedCategory)?.name ?? selectedCategory;
      chips.push({
        id: "category",
        value: categoryName,
        onRemove: () => onFilterChange({ q: searchQuery, category: null }),
      });
    }
    return chips;
  }, [searchQuery, selectedCategory, categories]);

  return (
    <div className="min-h-screen bg-powder text-blue-ink flex flex-col">
      <div className="w-full flex-1 px-[25px] py-6 sm:px-10 lg:px-[80px] flex flex-col">
        {/* ── Hero ────────────────────────────────────────── */}
        <section className="mb-8 lg:mb-10">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-xl">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-blue-ink tracking-tight leading-[1.15]">
                {t("heroTitle1")}{" "}
                <span className="text-[#5B9DA2] decoration-sky/40 underline-offset-4">
                  {t("heroTitleHighlight")}
                </span>
              </h1>
              <p className="text-xs sm:text-sm lg:text-base text-gray-soft mt-3 leading-relaxed font-medium">
                {t("heroSubtitle")}
              </p>
            </div>

            <div className="w-full lg:max-w-md">
              <SearchInput
                name="q"
                size="sm"
                value={searchQuery}
                onChange={(value) => onFilterChange({ q: value || null, category: selectedCategory })}
                placeholder={t("searchPlaceholder")}
                ariaLabel={t("searchPlaceholder")}
              />
            </div>
          </div>
        </section>

        {/* ── Browse by Interest ────────────────────────────── */}
        <section className="mb-12">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-blue-ink dark:text-white tracking-tight">
                {t("browseByInterest")}
              </h2>
              {selectedCategory && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sitomo/80 dark:bg-sky-950/60 text-sky-deep dark:text-sky-bright border border-sky/20">
                  {categories.find((c) => c.id === selectedCategory)?.name ?? selectedCategory}
                </span>
              )}
            </div>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => onFilterChange({ q: searchQuery, category: null })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all cursor-pointer active:scale-95"
              >
                <span>{tCommon("resetFilter")}</span>
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label={t("browseByInterest")}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 sm:gap-4"
          >
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isSelected = selectedCategory === cat.id;

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    onFilterChange({
                      q: searchQuery,
                      category: isSelected ? null : cat.id,
                    })
                  }
                  aria-pressed={isSelected}
                  className={`group relative flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl text-center cursor-pointer min-h-[128px] sm:min-h-[140px] transition-all duration-200 ease-out select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky/60 ${
                    isSelected
                      ? "bg-gradient-to-b from-sitomo/60 via-sitomo/30 to-white dark:from-sky-950/60 dark:via-sky-950/30 dark:to-slate-900 border-2 border-sky-deep dark:border-sky-bright shadow-md ring-4 ring-sky-deep/15 dark:ring-sky-bright/20 -translate-y-1"
                      : "bg-white dark:bg-slate-900 border border-sky/20 dark:border-white/10 hover:border-sky/50 dark:hover:border-sky/40 hover:shadow-md hover:-translate-y-1 active:scale-95"
                  }`}
                >
                  {/* Floating Active Checkmark Badge */}
                  {isSelected && (
                    <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-sky-deep dark:bg-sky-bright text-white dark:text-slate-900 flex items-center justify-center shadow-xs animate-in zoom-in-50 duration-150">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}

                  {/* Icon Container */}
                  <div
                    className={`w-12 h-12 sm:w-13 sm:h-13 rounded-2xl flex items-center justify-center mb-2.5 transition-all duration-200 ${
                      isSelected
                        ? "bg-sky-deep dark:bg-sky-bright text-white dark:text-slate-900 shadow-sm scale-105 ring-2 ring-white dark:ring-slate-900"
                        : "bg-sitomo/50 dark:bg-slate-800 text-sky-deep dark:text-sky-bright border border-sky/15 dark:border-white/5 group-hover:scale-110 group-hover:bg-sitomo"
                    }`}
                  >
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" aria-hidden="true" />
                  </div>

                  {/* Category Title */}
                  <span
                    className={`font-display text-xs sm:text-sm leading-snug line-clamp-2 transition-colors ${
                      isSelected
                        ? "font-extrabold text-sky-deep dark:text-sky-bright"
                        : "font-bold text-blue-ink dark:text-slate-200 group-hover:text-sky-deep dark:group-hover:text-sky-bright"
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Featured Majors ──────────────────────────────── */}
        <section className="flex-1 pb-16">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-lg sm:text-xl font-bold text-blue-ink tracking-tight">
              {selectedCategory
              ? t("categoryMajors", { category: categories.find((c) => c.id === selectedCategory)?.name ?? selectedCategory })
              : t("featuredMajors")}
            </h2>
            <Link
              href="/majors/all"
              className="group inline-flex items-center gap-1.5 text-xs font-bold text-sky-deep hover:text-sky transition-colors cursor-pointer"
            >
              <span>{t("viewAllMajors")}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </div>

          <ActiveFilterChips
            chips={activeChips}
            onClearAll={() => onFilterChange({ q: null, category: null })}
            totalResults={filteredMajors.length}
            resultsLabel={`${filteredMajors.length} ${tNav("majors")}`}
            clearAllLabel={tCommon("clearAllFilters")}
            className="mb-5"
          />

          {filteredMajors.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={t("noMajorsFound")}
              description={t("noMajorsHint")}
              action={
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => onFilterChange({ q: null, category: null })}
                >
                  {tCommon("clearAllFilters")}
                </Button>
              }
            />
          ) : (
            <>
              <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {paginatedMajors.map((major) => (
                  <li key={major.id} className="h-full">
                    <MajorCard major={major} />
                  </li>
                ))}
              </ul>

              {totalPages > 1 && (
                <Pagination
                  currentPage={safePage}
                  totalPages={totalPages}
                  onPageChange={(page) => updateUrl({ page })}
                  labels={{
                    prev: tCommon("prev"),
                    next: tCommon("next"),
                    page: tCommon("pageLabel"),
                    pageOf: tCommon("pageOf", { current: safePage, total: totalPages }),
                  }}
                />
              )}
            </>
          )}
        </section>
      </div>

      <Footer />
    </div>
  );
}

export default function MajorsPage() {
  return (
    <Suspense fallback={null}>
      <MajorsInner />
    </Suspense>
  );
}