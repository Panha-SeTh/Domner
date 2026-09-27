"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { MapPin, Building2 } from "lucide-react";
import { Link, usePathname, useRouter } from "@/src/i18n";
import Footer from "@/app/components/Footer";
import UniversityCard from "@/app/components/UniversityCard";
import {
  ActiveFilterChips,
  type ActiveChip,
  Button,
  EmptyState,
  FilterPill,
  FilterSelect,
  Pagination,
  SearchInput,
  type SelectOption,
} from "@/app/components/ui";
import {
  LOCATIONS,
  applyUniversityTranslations,
  type UniversityTranslations,
} from "@/app/data/universities";
import enUniversities from "@/app/data-translations/en/universities.json";
import kmUniversities from "@/app/data-translations/km/universities.json";

const ITEMS_PER_PAGE = 8;

function UniversitiesInner() {
  const t = useTranslations("universities");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const uniData = locale === "km" ? kmUniversities : enUniversities;

  const universities = useMemo(
    () =>
      applyUniversityTranslations(
        (uniData.items ?? {}) as unknown as Record<string, UniversityTranslations>
      ),
    [uniData]
  );

  const locations = useMemo(() => {
    const jsonLocations = uniData.locations;
    if (jsonLocations && jsonLocations.length > 0) {
      return jsonLocations.map((loc) => loc.name);
    }
    return LOCATIONS;
  }, [uniData]);

  const allLocations = locations[0] ?? "All Locations";

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const searchQuery = searchParams.get("q") ?? "";
  const selectedLocation = searchParams.get("location") ?? allLocations;
  const selectedType = searchParams.get("type");
  const currentPage = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);

  const updateUrl = (patch: {
    q?: string | null;
    location?: string | null;
    type?: string | null;
    page?: number;
  }) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (key === "page") {
        if (value === 1) params.delete(key);
        else params.set(key, String(value));
      } else if (value && value !== allLocations) {
        params.set(key, value as string);
      } else {
        params.delete(key);
      }
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const onFilterChange = (patch: {
    q?: string | null;
    location?: string | null;
    type?: string | null;
  }) => updateUrl({ ...patch, page: 1 });

  const filteredUniversities = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return universities.filter((uni) => {
      const matchesSearch =
        q === "" ||
        uni.name.toLowerCase().includes(q) ||
        uni.shortName.toLowerCase().includes(q) ||
        uni.location.toLowerCase().includes(q) ||
        uni.popularMajors.some((m) => m.toLowerCase().includes(q)) ||
        uni.facultiesList?.some(
          (f) =>
            f.facultyName.toLowerCase().includes(q) ||
            f.majors.some((m) => m.toLowerCase().includes(q))
        );

      const matchesLocation =
        selectedLocation === allLocations || uni.location === selectedLocation;

      const matchesType = !selectedType || uni.type === selectedType;

      return Boolean(matchesSearch && matchesLocation && matchesType);
    });
  }, [searchQuery, selectedLocation, selectedType, allLocations, universities]);

  const totalPages = Math.max(1, Math.ceil(filteredUniversities.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUniversities = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredUniversities.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredUniversities, safePage]);

  const locationOptions: SelectOption[] = locations.map((loc) => ({ value: loc, label: loc }));

  const hasActiveFilters =
    searchQuery !== "" || selectedLocation !== allLocations || selectedType !== null;

  const activeChips = useMemo(() => {
    const chips: ActiveChip[] = [];
    if (searchQuery.trim()) {
      chips.push({
        id: "search",
        value: `"${searchQuery.trim()}"`,
        onRemove: () => onFilterChange({ q: null, location: selectedLocation, type: selectedType }),
      });
    }
    if (selectedType) {
      chips.push({
        id: "type",
        value: selectedType === "Public" ? t("public") : t("private"),
        onRemove: () => onFilterChange({ q: searchQuery, location: selectedLocation, type: null }),
      });
    }
    if (selectedLocation && selectedLocation !== allLocations) {
      chips.push({
        id: "location",
        value: selectedLocation,
        onRemove: () => onFilterChange({ q: searchQuery, location: null, type: selectedType }),
      });
    }
    return chips;
  }, [searchQuery, selectedType, selectedLocation, allLocations, t]);

  return (
    <div className="min-h-screen bg-powder text-blue-ink flex flex-col">
      <div className="w-full flex-1 px-[25px] py-6 sm:px-10 lg:px-[80px] flex flex-col">
        <section className="relative rounded-2xl overflow-hidden mb-10 border border-sky/20 min-h-[260px] sm:min-h-[300px] md:min-h-[340px] flex items-center shadow-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://www.waca.or.jp/en/wp-content/uploads/2021/03/vasily-koloda-8CqDvPuo_kI-unsplash-860x573.jpg"
            alt=""
            role="presentation"
            width={860}
            height={573}
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/30" />

          <div className="relative z-10 p-6 sm:p-10 md:p-14 max-w-2xl w-full">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.15] mb-6 drop-shadow-sm">
              {t("heroTitle")}
            </h1>

            <SearchInput
              name="q"
              value={searchQuery}
              onChange={(value) => onFilterChange({ q: value || null, location: selectedLocation, type: selectedType })}
              placeholder={t("searchPlaceholder")}
              ariaLabel={t("searchPlaceholder")}
              className="max-w-md"
            />
          </div>
        </section>

        <section className="mb-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-4 border-b border-sky/15">
            <div>
              <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-blue-ink tracking-tight">
                {t("sectionTitle")}
              </h2>
              <p className="text-xs sm:text-sm text-gray-soft mt-1.5 font-medium">
                {t("sectionSubtitle")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div role="group" aria-label={t("filterTypeLabel")} className="flex items-center gap-1.5 bg-white/80 dark:bg-panel p-1 rounded-full border border-sky/20">
                {[t("public"), t("private")].map((type) => {
                  const rawType = type === t("public") ? "Public" : "Private";
                  const isSelected = selectedType === rawType;
                  return (
                    <FilterPill
                      key={rawType}
                      label={type}
                      selected={isSelected}
                      onClick={() =>
                        onFilterChange({ q: searchQuery, location: selectedLocation, type: isSelected ? null : rawType })
                      }
                    />
                  );
                })}
              </div>

              <FilterSelect
                name="location"
                value={selectedLocation}
                onChange={(value) => onFilterChange({ q: searchQuery, location: value, type: selectedType })}
                options={locationOptions}
                ariaLabel={t("filterLocationLabel")}
                isActive={selectedLocation !== allLocations}
              />
            </div>
          </div>

          <ActiveFilterChips
            chips={activeChips}
            onClearAll={() => onFilterChange({ q: null, location: null, type: null })}
            totalResults={filteredUniversities.length}
            resultsLabel={`${filteredUniversities.length} ${tNav("universities")}`}
            clearAllLabel={tCommon("clearAllFilters")}
            className="mt-3"
          />
        </section>

        <section className="flex-1 pb-16">
          {filteredUniversities.length === 0 ? (
            <EmptyState
              icon={Building2}
              title={t("noUniversitiesFound")}
              description={t("noUniversitiesHint")}
              action={
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => onFilterChange({ q: null, location: null, type: null })}
                >
                  {tCommon("clearAllFilters")}
                </Button>
              }
            />
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {paginatedUniversities.map((uni) => (
                <li key={uni.id} className="h-full">
                  <UniversityCard university={uni} />
                </li>
              ))}
            </ul>
          )}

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
        </section>
      </div>

      <Footer />
    </div>
  );
}

export default function UniversitiesPage() {
  return (
    <Suspense fallback={null}>
      <UniversitiesInner />
    </Suspense>
  );
}