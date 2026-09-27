"use client";

import { Link } from "@/src/i18n";
import { AlertTriangle, Calendar, Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import SaveItemButton from "./SaveItemButton";
import { deadlineLabel, deadlineState, type ScholarshipView } from "@/app/lib/adapters";
import type { Scholarship } from "@/app/data/scholarships";

/**
 * Standardized Scholarship Card:
 * - 16:10 top media header with hover zoom
 * - Urgency badge / Coverage pill top-left
 * - 40px SaveItemButton top-right
 * - Clear provider subline + title + badges
 * - Dateline footer with deadline & view more affordance
 */
export default function ScholarshipCard({
  scholarship,
  variant = "standard",
  showProvider = true,
}: {
  scholarship: ScholarshipView | Scholarship;
  variant?: "standard" | "photo";
  showProvider?: boolean;
}) {
  const locale = useLocale();
  const tCommon = useTranslations("common");

  const view = scholarship as Partial<ScholarshipView>;
  const rawDeadline = view.deadlineAt ?? (
    scholarship.deadline && !Number.isNaN(Date.parse(scholarship.deadline))
      ? new Date(scholarship.deadline).toISOString()
      : null
  );

  const deadline = deadlineState(rawDeadline);
  const closed = deadline.kind === "closed";
  const closingSoon = deadline.kind === "open" && deadline.daysLeft <= 14;
  const urgent = deadline.kind === "open" && deadline.daysLeft <= 3;
  const check = view.infoCheck;

  // Standard high-clarity unified card variant (Default)
  if (variant === "standard") {
    return (
      <Link
        href={`/scholarships/${scholarship.id}`}
        className={`group flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-sky/15 dark:border-white/10 hover:border-sky/40 dark:hover:border-sky/50 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 overflow-hidden cursor-pointer ${
          closed ? "opacity-75" : ""
        }`}
      >
        {/* Top Media Container */}
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-100 dark:bg-slate-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={scholarship.image}
            alt={scholarship.title}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.src = "/images/scholarships/campus.jpg";
            }}
            className={`w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out ${
              closed ? "grayscale" : ""
            }`}
          />

          {/* Floating Badges (Top Left) */}
          <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 z-10 pointer-events-none">
            {closed ? (
              <span className="rounded-full bg-slate-900/90 backdrop-blur-md px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-xs">
                {tCommon("closed")}
              </span>
            ) : closingSoon ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold shadow-xs backdrop-blur-md ${
                  urgent ? "bg-rose-600 text-white" : "bg-amber-500 text-white"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{deadlineLabel(deadline, locale)}</span>
              </span>
            ) : scholarship.coverage ? (
              <span className="rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-2.5 py-1 text-[11px] font-extrabold text-sky-deep dark:text-sky-bright border border-sky/20 dark:border-sky/40 shadow-xs">
                {scholarship.coverage}
              </span>
            ) : null}
          </div>

          {/* Floating Bookmark Button (Top Right) */}
          <div className="absolute top-3 right-3 z-10">
            <SaveItemButton
              variant="card-action"
              item={{
                id: String(scholarship.id),
                apiId: view.apiId,
                type: "scholarship",
                title: scholarship.title,
                subtitle: scholarship.provider,
                image: scholarship.image,
                badge: scholarship.coverage,
                deadline: scholarship.deadline,
                link: `/scholarships/${scholarship.id}`,
              }}
            />
          </div>
        </div>

        {/* Card Body */}
        <div className="flex flex-col flex-1 p-4 sm:p-5">
          {/* Eyebrow / Provider */}
          {showProvider && scholarship.provider && (
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-deep dark:text-sky-bright line-clamp-1 mb-1">
              {scholarship.provider}
            </p>
          )}

          {/* Title */}
          <h3 className="font-display text-base font-extrabold text-blue-ink dark:text-white leading-snug line-clamp-2 group-hover:text-sky-deep dark:group-hover:text-sky-bright transition-colors min-h-[44px]">
            {scholarship.title}
          </h3>

          {/* Tags Row */}
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            {scholarship.coverage && (
              <span className="rounded-full bg-sitomo/70 dark:bg-sky-950/60 px-2.5 py-1 text-[11px] font-bold text-sky-deep dark:text-sky-200 border border-sky/15 dark:border-sky/40">
                {scholarship.coverage}
              </span>
            )}
            {scholarship.degreeLevel && (
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {scholarship.degreeLevel}
              </span>
            )}
          </div>

          {/* Footer Row */}
          <div className="mt-auto pt-4">
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-sky/10 dark:border-white/10 text-xs font-semibold">
              <span className={`inline-flex items-center gap-1.5 ${closed ? "text-slate-400" : "text-slate-600 dark:text-slate-400"}`}>
                <Calendar className="w-3.5 h-3.5 shrink-0 text-sky-deep dark:text-sky-bright" />
                <span className="truncate">{closed ? tCommon("closed") : `${tCommon("deadline")}: ${scholarship.deadline}`}</span>
              </span>

              {check?.isRisky ? (
                <span
                  className="inline-flex items-center gap-1 shrink-0 text-amber-600 dark:text-amber-400 font-bold"
                  title={check.reasons?.join(" ")}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Check</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-sky-deep dark:text-sky-bright font-bold shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <span>{tCommon("viewMore")}</span>
                  <span aria-hidden="true">→</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
    );
  }

  // Legacy full-bleed photo card (retained for backward compatibility)
  return (
    <Link
      href={`/scholarships/${scholarship.id}`}
      className={`group relative aspect-[4/3] min-h-[190px] rounded-2xl overflow-hidden cursor-pointer border border-sky/15 dark:border-white/10 hover:border-sky transition-colors duration-150 ease-out block bg-sitomo/40 ${
        closed ? "opacity-80" : ""
      }`}
    >
      {/* Full Card Image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={scholarship.image}
        alt={scholarship.title}
        onError={(e) => {
          e.currentTarget.src = "/images/scholarships/campus.jpg";
        }}
        className={`absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300 ease-out ${
          closed ? "grayscale" : ""
        }`}
      />

      {/* Floating Badges (Top Left) */}
      <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5 z-10 pointer-events-none">
        {closed ? (
          <span className="rounded-full bg-slate-900/90 backdrop-blur-md px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
            {tCommon("closed")}
          </span>
        ) : closingSoon ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
              urgent ? "bg-rose-600 text-white" : "bg-amber-500 text-white"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{deadlineLabel(deadline, locale)}</span>
          </span>
        ) : scholarship.coverage ? (
          <span className="rounded-full bg-sitomo/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-extrabold text-sky-deep border border-sky/20">
            {scholarship.coverage}
          </span>
        ) : null}
      </div>

      {/* Floating Save Button on Image (Top Right) */}
      <div className="absolute top-3 right-3 z-10">
        <SaveItemButton
          variant="card-action"
          item={{
            id: String(scholarship.id),
            apiId: view.apiId,
            type: "scholarship",
            title: scholarship.title,
            subtitle: scholarship.provider,
            image: scholarship.image,
            badge: scholarship.coverage,
            deadline: scholarship.deadline,
            link: `/scholarships/${scholarship.id}`,
          }}
        />
      </div>

      {/* Bottom Gradient Overlay for Text */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-3.5 sm:p-4 z-10">
        {showProvider && scholarship.provider && (
          <p className="text-[10px] sm:text-[11px] font-bold text-sky-bright uppercase tracking-wider line-clamp-1 mb-0.5 drop-shadow-xs">
            {scholarship.provider}
          </p>
        )}

        <h3 className="font-display text-sm sm:text-base font-extrabold text-white tracking-tight leading-snug drop-shadow-sm mb-1.5 group-hover:text-sky-bright transition-colors line-clamp-2">
          {scholarship.title}
        </h3>

        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-white/80 font-medium drop-shadow-xs">
          <Calendar className="w-3.5 h-3.5 text-sky-bright shrink-0" />
          <span>{closed ? tCommon("closed") : `${tCommon("deadline")}: ${scholarship.deadline}`}</span>
        </div>
      </div>
    </Link>
  );
}
