"use client";

import { Link } from "@/src/i18n";
import { MapPin, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import SaveItemButton from "./SaveItemButton";
import type { University } from "@/app/data/universities";

interface UniversityCardProps {
  university: University;
  className?: string;
}

/**
 * Standardized University Card:
 * - 16:10 campus photo header with subtle hover zoom
 * - Type badge ("Public" / "Private") top-left
 * - 40px SaveItemButton top-right
 * - Location subline with MapPin + university title + shortName pill
 * - Popular majors tags
 * - Tuition / Programs footer with "View more →"
 */
export default function UniversityCard({
  university,
  className = "",
}: UniversityCardProps) {
  const tCommon = useTranslations("common");

  return (
    <Link
      href={`/universities/${university.id}`}
      className={`group flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-sky/15 dark:border-white/10 hover:border-sky/40 dark:hover:border-sky/50 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer ${className}`}
    >
      {/* Top Media Header */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={university.image}
          alt={university.name}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            e.currentTarget.src = "/images/scholarships/campus.jpg";
          }}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
        />

        {/* Floating Badges (Top Left) */}
        <div className="absolute top-3 left-3 z-10 pointer-events-none">
          <span className="rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-2.5 py-1 text-[11px] font-extrabold text-blue-ink dark:text-white border border-sky/20 dark:border-white/10 shadow-xs">
            {university.type}
          </span>
        </div>

        {/* Floating Bookmark Button (Top Right) */}
        <div className="absolute top-3 right-3 z-10">
          <SaveItemButton
            variant="card-action"
            item={{
              id: university.id,
              slug: university.id,
              type: "university",
              title: university.name,
              subtitle: university.location,
              image: university.image,
              badge: university.type,
              link: `/universities/${university.id}`,
            }}
          />
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-col flex-1 p-4 sm:p-5">
        {/* Location Eyebrow */}
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
            <MapPin className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright shrink-0" aria-hidden="true" />
            <span className="truncate">{university.location}</span>
          </span>

          {university.shortName && (
            <span className="rounded-full bg-sitomo/70 dark:bg-sky-950/60 px-2 py-0.5 text-[10px] font-extrabold text-sky-deep dark:text-sky-200 border border-sky/20 shrink-0">
              {university.shortName}
            </span>
          )}
        </div>

        {/* University Name */}
        <h3 className="font-display text-base font-extrabold text-blue-ink dark:text-white leading-snug line-clamp-2 group-hover:text-sky-deep dark:group-hover:text-sky-bright transition-colors min-h-[44px]">
          {university.name}
        </h3>

        {/* Popular Majors / Highlights */}
        {university.popularMajors && university.popularMajors.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            {university.popularMajors.slice(0, 2).map((major, i) => (
              <span
                key={i}
                className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 truncate max-w-[150px]"
                title={major}
              >
                {major}
              </span>
            ))}
            {university.popularMajors.length > 2 && (
              <span className="text-[10px] font-semibold text-slate-400">
                +{university.popularMajors.length - 2}
              </span>
            )}
          </div>
        )}

        {/* Footer Row */}
        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-sky/10 dark:border-white/10 text-xs font-semibold">
            <span className="text-slate-500 dark:text-slate-400 truncate">
              {university.tuitionFee ? (
                <span className="font-semibold text-blue-ink dark:text-slate-200">
                  {university.tuitionFee}
                </span>
              ) : university.programs && university.programs.length > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright" />
                  <span>{university.programs.length} Programs</span>
                </span>
              ) : (
                <span>Accredited</span>
              )}
            </span>

            <span className="inline-flex items-center gap-1 text-sky-deep dark:text-sky-bright font-bold shrink-0 group-hover:translate-x-0.5 transition-transform">
              <span>{tCommon("viewMore")}</span>
              <span aria-hidden="true">→</span>
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
