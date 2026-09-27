"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Compass } from "lucide-react";
import { Link, usePathname, useRouter } from "@/src/i18n";
import {
  ActiveFilterChips,
  type ActiveChip,
  Button,
  EmptyState,
  FilterPill,
  Pagination,
  SearchInput,
} from "@/app/components/ui";
import {
  applyMajorTranslations,
  applyMajorCategoriesTranslations,
  type MajorTranslations,
} from "@/app/data/majors";
import enMajors from "@/app/data-translations/en/majors.json";
import kmMajors from "@/app/data-translations/km/majors.json";
import Footer from "@/app/components/Footer";
import MajorCard from "@/app/components/MajorCard";

const ITEMS_PER_PAGE = 8;

function AllMajorsInner() {
  const t = useTranslations("allMajors");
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

  const categories = useMemo(() => applyMajorCategoriesTranslations(majorsData), [majorsData]);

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
        {/* ── Page Header & Search ─────────────────────────── */}
        <section className="mb-8 lg:mb-10">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-2xl">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-blue-ink tracking-tight leading-[1.15]">
                {t("heroTitle")}
              </h1>
              <p className="text-xs sm:text-sm lg:text-base text-gray-soft mt-3 leading-relaxed font-medium">
                {t("heroSubtitle")}
              </p>
            </div>

            <SearchInput
              name="q"
              value={searchQuery}
              onChange={(value) => onFilterChange({ q: value || null, category: selectedCategory })}
              placeholder={t("searchPlaceholder")}
              ariaLabel={t("searchPlaceholder")}
              className="w-full lg:max-w-md"
            />
          </div>
        </section>

        {/* ── Category Filter Pills ────────────────────────── */}
        <section className="mb-8 overflow-x-auto pb-2 scrollbar-none">
          <div role="group" aria-label={t("filterByCategory")} className="flex items-center gap-2 min-w-max">
            <FilterPill
              label={t("allMajors")}
              selected={selectedCategory === null}
              onClick={() => onFilterChange({ q: searchQuery, category: null })}
            />
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <FilterPill
                  key={cat.id}
                  label={cat.name}
                  selected={isSelected}
                  onClick={() =>
                    onFilterChange({ q: searchQuery, category: isSelected ? null : cat.id })
                  }
                />
              );
            })}
          </div>
        </section>

        {/* ── Majors Grid ───────────────────────────────────── */}
        <section className="flex-1 pb-16">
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
              icon={Compass}
              title={t("noMajorsMatch")}
              description={t("noMajorsMatchHint")}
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

export default function AllMajorsPage() {
  return (
    <Suspense fallback={null}>
      <AllMajorsInner />
    </Suspense>
  );
}