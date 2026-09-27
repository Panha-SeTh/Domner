"use client";

import { Link } from "@/src/i18n";
import { Briefcase } from "lucide-react";
import { useTranslations } from "next-intl";
import SaveItemButton from "./SaveItemButton";
import type { CareerItem } from "@/app/data/careers";

interface CareerCardProps {
  career: CareerItem;
  className?: string;
}

/**
 * Standardized Career Card:
 * - 16:10 image header with subtle hover zoom
 * - Category badge top-left
 * - 40px SaveItemButton top-right
 * - Education requirement eyebrow with Briefcase icon
 * - Career title with 2-line clamp and min-height
 * - Key skills / tags row
 * - Job Market Demand footer with "View more →"
 */
export default function CareerCard({ career, className = "" }: CareerCardProps) {
  const t = useTranslations("careers");
  const tCommon = useTranslations("common");

  const categoryName = career.categoryLabel ?? career.category;

  return (
    <Link
      href={`/careers/${career.id}`}
      className={`group flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-sky/15 dark:border-white/10 hover:border-sky/40 dark:hover:border-sky/50 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer ${className}`}
    >
      {/* Top Media Header */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={career.image}
          alt={career.title}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            e.currentTarget.src = "/images/scholarships/campus.jpg";
          }}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out"
        />

        {/* Floating Category Badge (Top Left) */}
        <div className="absolute top-3 left-3 z-10 pointer-events-none">
          <span className="rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-2.5 py-1 text-[11px] font-extrabold text-blue-ink dark:text-white border border-sky/20 dark:border-white/10 shadow-xs">
            {categoryName}
          </span>
        </div>

        {/* Floating Bookmark Button (Top Right) */}
        <div className="absolute top-3 right-3 z-10">
          <SaveItemButton
            variant="card-action"
            item={{
              id: career.id,
              slug: career.id,
              type: "career",
              title: career.title,
              subtitle: categoryName,
              image: career.image,
              badge: career.jobMarketDemand,
              link: `/careers/${career.id}`,
            }}
          />
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-col flex-1 p-4 sm:p-5">
        {/* Eyebrow: Education Requirement */}
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 truncate">
          <Briefcase className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright shrink-0" aria-hidden="true" />
          <span className="truncate">{career.educationRequired || "Degree Required"}</span>
        </div>

        {/* Career Title */}
        <h3 className="font-display text-base font-extrabold text-blue-ink dark:text-white leading-snug line-clamp-2 group-hover:text-sky-deep dark:group-hover:text-sky-bright transition-colors min-h-[44px]">
          {career.title}
        </h3>

        {/* Key Skills / Tags */}
        {career.keySkills && career.keySkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            {career.keySkills.slice(0, 2).map((skill, i) => (
              <span
                key={i}
                className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 truncate max-w-[140px]"
                title={skill}
              >
                {skill}
              </span>
            ))}
            {career.jobMarketDemand && (
              <span className="rounded-full bg-sitomo/70 dark:bg-sky-950/60 px-2.5 py-1 text-[11px] font-bold text-sky-deep dark:text-sky-200 border border-sky/15">
                {career.jobMarketDemand}
              </span>
            )}
          </div>
        )}

        {/* Footer Row */}
        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-sky/10 dark:border-white/10 text-xs font-semibold">
            <span className="text-slate-500 dark:text-slate-400 truncate">
              {t("marketDemand")}{" "}
              <span className="font-bold text-sky-deep dark:text-sky-bright">
                {career.jobMarketDemand}
              </span>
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
