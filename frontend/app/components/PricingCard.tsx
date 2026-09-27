"use client";

import React from "react";
import { Link } from "@/src/i18n";
import { Check, ArrowUpRight } from "lucide-react";
import type { PricingPlan } from "../data/pricing";

interface PricingCardProps {
  plan: PricingPlan;
  onSelectAction?: (plan: PricingPlan) => void;
}

export default function PricingCard({ plan, onSelectAction }: PricingCardProps) {
  const isRecommended = plan.isRecommended;

  const handleCtaClick = (e: React.MouseEvent) => {
    if (plan.ctaAction === "contact" && onSelectAction) {
      e.preventDefault();
      onSelectAction(plan);
    }
  };

  const renderCtaButton = () => {
    const isExternal =
      plan.ctaHref?.startsWith("http") || plan.ctaHref?.startsWith("#");

    const buttonClass = isRecommended
      ? "w-full py-3 px-5 rounded-md text-xs sm:text-sm font-extrabold bg-[#D4F768] hover:bg-[#C2EB4E] text-[#102403] shadow-md hover:shadow-lg transition-all duration-150 text-center flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer"
      : "w-full py-3 px-5 rounded-md text-xs sm:text-sm font-bold border border-sky/30 dark:border-white/15 bg-[#F2F8F8] hover:bg-sitomo text-blue-ink dark:bg-white/5 dark:hover:bg-white/10 dark:text-white transition-all duration-150 text-center flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer";

    if (plan.ctaAction === "contact" || !plan.ctaHref) {
      return (
        <button
          type="button"
          onClick={handleCtaClick}
          className={buttonClass}
          aria-label={plan.ctaLabel}
        >
          <span>{plan.ctaLabel}</span>
        </button>
      );
    }

    if (isExternal) {
      return (
        <a
          href={plan.ctaHref}
          onClick={handleCtaClick}
          className={buttonClass}
          aria-label={plan.ctaLabel}
        >
          <span>{plan.ctaLabel}</span>
          {plan.ctaLabel.includes("↗") ? null : (
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          )}
        </a>
      );
    }

    return (
      <Link
        href={plan.ctaHref}
        onClick={handleCtaClick}
        className={buttonClass}
        aria-label={plan.ctaLabel}
      >
        <span>{plan.ctaLabel}</span>
        {plan.ctaLabel.includes("↗") ? null : (
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        )}
      </Link>
    );
  };

  return (
    <div
      className={`flex flex-col h-full rounded-2xl p-6 sm:p-7 relative transition-all duration-200 ${
        isRecommended
          ? "bg-[#0E1719] dark:bg-[#091012] border-2 border-[#7AB3B7]/70 text-white shadow-xl shadow-sky/10"
          : "bg-panel border border-sky/20 dark:border-white/10 shadow-sm hover:shadow-md hover:border-sky/40"
      }`}
    >
      {/* Luminous aura glow for the recommended card matching the screenshot */}
      {isRecommended && (
        <>
          <div
            className="absolute -top-12 -right-12 w-48 h-48 bg-[#7AB3B7]/25 rounded-full blur-3xl pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute top-1/3 -right-6 w-32 h-32 bg-[#D4F768]/15 rounded-full blur-2xl pointer-events-none"
            aria-hidden="true"
          />
        </>
      )}

      {/* Card Header: Plan Name & Optional Badge */}
      <div className="flex items-center justify-between gap-2 min-h-[30px] relative z-10">
        <h3
          className={`font-display font-extrabold text-xl tracking-tight ${
            isRecommended ? "text-white" : "text-blue-ink dark:text-white"
          }`}
        >
          {plan.name}
        </h3>

        {plan.badge && (
          <span
            className={
              isRecommended
                ? "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#D4F768] text-[#122804] shadow-xs shrink-0"
                : "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sitomo text-sky-deep border border-sky/25 shrink-0"
            }
          >
            {plan.badge}
          </span>
        )}
      </div>

      {/* Price section */}
      <div className="mt-4 flex items-baseline gap-1 relative z-10">
        <span
          className={`font-display font-extrabold text-4xl sm:text-[44px] tracking-tight leading-none ${
            isRecommended ? "text-white" : "text-blue-ink dark:text-white"
          }`}
        >
          {plan.price}
        </span>
        {plan.period && (
          <span
            className={`text-xs font-semibold ${
              isRecommended ? "text-slate-300" : "text-gray-soft dark:text-gray-400"
            }`}
          >
            {plan.period}
          </span>
        )}
      </div>

      {/* Savings badge / chip (if present) */}
      <div className="mt-3 min-h-[26px] flex items-center relative z-10">
        {plan.savingsBadge ? (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
              isRecommended
                ? "bg-[#D4F768]/15 border border-[#D4F768]/30 text-[#D4F768]"
                : "bg-sitomo/70 border border-sky/30 text-sky-deep dark:bg-sky/10 dark:border-sky/40 dark:text-sky-bright"
            }`}
          >
            {plan.savingsBadge}
          </span>
        ) : (
          <div className="h-4" aria-hidden="true" />
        )}
      </div>

      {/* Key Metric / Included Allowance */}
      <div className="mt-2 min-h-[20px] relative z-10">
        {plan.metricText ? (
          <p
            className={`font-mono text-xs font-medium tracking-tight ${
              isRecommended ? "text-slate-300" : "text-gray-body dark:text-gray-300"
            }`}
          >
            {plan.metricText}
          </p>
        ) : (
          <div className="h-4" aria-hidden="true" />
        )}
      </div>

      {/* Description / Subtitle pitch */}
      <p
        className={`mt-3 text-xs sm:text-[13px] leading-relaxed min-h-[38px] relative z-10 ${
          isRecommended ? "text-slate-300" : "text-gray-body dark:text-gray-300"
        }`}
      >
        {plan.description}
      </p>

      {/* Divider */}
      <hr
        className={`my-5 relative z-10 ${
          isRecommended
            ? "border-white/10"
            : "border-sky/15 dark:border-white/10"
        }`}
      />

      {/* Features Checklist */}
      <ul className="space-y-3 mb-8 flex-1 relative z-10" aria-label={`${plan.name} features`}>
        {plan.features.map((feature: string, idx: number) => (
          <li key={idx} className="flex items-start gap-2.5">
            <Check
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isRecommended ? "text-[#D4F768]" : "text-emerald-600 dark:text-sky-bright"
              }`}
              aria-hidden="true"
            />
            <span
              className={`text-xs leading-relaxed ${
                isRecommended ? "text-slate-200" : "text-gray-body dark:text-gray-200"
              }`}
            >
              {feature}
            </span>
          </li>
        ))}
      </ul>

      {/* Bottom CTA Button */}
      <div className="mt-auto pt-2 relative z-10">{renderCtaButton()}</div>
    </div>
  );
}
