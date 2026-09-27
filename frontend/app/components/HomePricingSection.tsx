"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/src/i18n";
import ContactModal from "@/app/components/ContactModal";
import {
  PREMIUM_DURATION_OPTIONS,
  type BillingDuration,
} from "@/app/data/pricing";
import {
  Handshake,
  Users,
  Check,
  X,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  ArrowRight,
} from "lucide-react";

export default function HomePricingSection() {
  const locale = useLocale();
  const isKm = locale === "km";
  const t = useTranslations("pricingData");

  const [duration, setDuration] = useState<BillingDuration>("3m");
  const [contactOpen, setContactOpen] = useState(false);

  const activeOption = PREMIUM_DURATION_OPTIONS[duration];

  return (
    <section
      id="pricing"
      className="py-20 lg:py-24 bg-white dark:bg-background-dark scroll-mt-20 relative"
      aria-label={isKm ? "គម្រោងតម្លៃ" : "Pricing & Plans"}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center">
        {/* ── Section Header ── */}
        <div className="text-center max-w-3xl mx-auto flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-sky/10 dark:bg-sky/15 border border-sky/20 dark:border-white/10 text-sky-deep dark:text-sky-bright mb-4">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isKm ? "តម្លៃច្បាស់លាស់ និងសមរម្យ" : "Simple, Transparent Pricing"}</span>
          </div>

          <h2 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[2.75rem] text-blue-ink dark:text-white tracking-tight leading-tight">
            {isKm ? (
              <>
                គម្រោងសមរម្យសម្រាប់គ្រប់ដំណាក់កាលសិក្សា <br />
                <span className="text-[#5B9DA2] dark:text-sky-bright">ងាយស្រួល និងច្បាស់លាស់</span>
              </>
            ) : (
              <>
                Plans Built for Every Student & Organization <br />
                <span className="text-[#5B9DA2] dark:text-sky-bright">Simple, Fair & Flexible</span>
              </>
            )}
          </h2>

          <p className="mt-4 font-body text-sm sm:text-base text-gray-body dark:text-gray-300 leading-relaxed max-w-2xl font-medium">
            {isKm
              ? "ចាប់ផ្តើមដោយមិនគិតថ្លៃ ឬបង្កើនសមត្ថភាពជាមួយគម្រោង Premium និងភាពជាដៃគូ។ គ្មានកិច្ចសន្យាចងភ្ជាប់។"
              : "Start free with all core explorers, or upgrade to Premium for online workshops, live Q&As, and unlimited mock tests."}
          </p>

          {/* ── Duration Switcher (Pill Style) ── */}
          <div className="mt-8 inline-flex items-center p-1.5 rounded-full bg-powder/70 dark:bg-panel border border-sky/25 dark:border-white/10 shadow-xs">
            <button
              type="button"
              onClick={() => setDuration("1m")}
              className={`px-5 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                duration === "1m"
                  ? "bg-sky-deep text-white shadow-sm"
                  : "text-gray-body dark:text-gray-300 hover:text-blue-ink dark:hover:text-white"
              }`}
            >
              {t("month1")}
            </button>

            <button
              type="button"
              onClick={() => setDuration("3m")}
              className={`px-5 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                duration === "3m"
                  ? "bg-sky-deep text-white shadow-sm"
                  : "text-gray-body dark:text-gray-300 hover:text-blue-ink dark:hover:text-white"
              }`}
            >
              <span>{t("month3")}</span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  duration === "3m"
                    ? "bg-white text-sky-deep"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                }`}
              >
                {t("save11")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDuration("6m")}
              className={`px-5 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                duration === "6m"
                  ? "bg-sky-deep text-white shadow-sm"
                  : "text-gray-body dark:text-gray-300 hover:text-blue-ink dark:hover:text-white"
              }`}
            >
              <span>{t("month6")}</span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  duration === "6m"
                    ? "bg-white text-sky-deep"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                }`}
              >
                {t("save22")}
              </span>
            </button>
          </div>

          {/* ── Trust Badges ── */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-gray-soft dark:text-gray-400 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-bright" />
              {isKm ? "គ្មានកិច្ចសន្យាចងភ្ជាប់" : "No hidden fees"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-bright" />
              {isKm ? "លុបចោលបានគ្រប់ពេល" : "Cancel or switch anytime"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-bright" />
              {isKm ? "គាំទ្រការទូទាត់ KHQR / Bakong" : "KHQR / Bakong & Card payments"}
            </span>
          </div>
        </div>

        {/* ── 3-Tier Pricing Cards Grid ── */}
        <div
          className="mt-12 sm:mt-14 w-full grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch"
        >
          {/* ═════════ CARD 1: FREEMIUM ═════════ */}
          <div className="flex flex-col h-full rounded-2xl p-6 sm:p-8 bg-panel border border-sky/25 dark:border-white/10 shadow-sm hover:shadow-md transition-all duration-200">
            <div className="min-h-[36px]">
              <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-sky-deep dark:text-sky-bright tracking-tight">
                {t("freemium")}
              </h3>
            </div>

            <div className="mt-5 flex items-baseline gap-1.5">
              <span className="font-display font-extrabold text-3xl sm:text-4xl text-sky-deep dark:text-sky-bright leading-none">
                $0
              </span>
              <span className="text-sm font-semibold text-gray-soft dark:text-gray-400">
                {t("perMonth")}
              </span>
            </div>
            <p className="mt-1 text-xs text-gray-body dark:text-gray-300 font-medium">
              {t("freeAccess")}
            </p>

            <hr className="my-6 border-t border-sky/15 dark:border-white/10" />

            <ul className="space-y-3.5 flex-1">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.majors")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.universities")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.scholarships")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.opportunities")}
                </span>
              </li>
              <li className="flex items-start gap-2.5 opacity-40">
                <X className="w-4 h-4 text-gray-400 dark:text-gray-500 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] text-gray-400 dark:text-gray-500 line-through leading-relaxed">
                  {t("features.workshops")}
                </span>
              </li>
              <li className="flex items-start gap-2.5 opacity-40">
                <X className="w-4 h-4 text-gray-400 dark:text-gray-500 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] text-gray-400 dark:text-gray-500 line-through leading-relaxed">
                  {t("features.mockTests")}
                </span>
              </li>
            </ul>

            <div className="mt-8 pt-2">
              <Link
                href="/auth/signup"
                className="w-full py-3 px-5 rounded-full text-sm font-bold border border-sky/30 dark:border-white/15 bg-white hover:bg-sitomo text-blue-ink dark:bg-white/5 dark:hover:bg-white/10 dark:text-white transition-all duration-150 text-center flex items-center justify-center gap-1.5 shadow-xs cursor-pointer active:scale-98"
              >
                <span>{t("getStartedFree")}</span>
              </Link>
            </div>
          </div>

          {/* ═════════ CARD 2: PREMIUM (RECOMMENDED / FEATURED) ═════════ */}
          <div className="flex flex-col h-full rounded-2xl p-6 sm:p-8 bg-panel border-2 border-sky-deep/50 dark:border-sky-bright/50 shadow-md relative overflow-hidden transition-all duration-200 lg:-translate-y-1.5">
            <div className="flex items-center justify-between gap-2 min-h-[36px]">
              <div>
                <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-sky-deep dark:text-sky-bright tracking-tight">
                  {t("premium")}
                </h3>
                <p className="text-xs font-semibold text-gray-soft dark:text-gray-400">
                  {t("subscriptionPlan")}
                </p>
              </div>

              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-[#7AB3B7] text-white shadow-xs whitespace-nowrap">
                {t("recommended")}
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2 flex-wrap">
              <span className="font-display font-extrabold text-3xl sm:text-4xl text-sky-deep dark:text-sky-bright leading-none">
                {activeOption.price}
              </span>
              <span className="text-sm font-semibold text-gray-soft dark:text-gray-400">
                {duration === "1m"
                  ? t("perMonth")
                  : duration === "3m"
                  ? t("per3Months")
                  : t("per6Months")}
              </span>
              {duration !== "1m" && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  {duration === "3m" ? t("save11") : t("save22")}
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-gray-body dark:text-gray-300 font-medium">
              {duration === "1m"
                ? t("billedMonthly")
                : t("billedMulti", {
                    price: activeOption.price,
                    period:
                      duration === "3m"
                        ? t("month3").toLowerCase()
                        : t("month6").toLowerCase(),
                    monthly:
                      duration === "3m"
                        ? t("moEquivalent3")
                        : t("moEquivalent6"),
                  })}
            </p>

            <hr className="my-6 border-t border-sky/15 dark:border-white/10" />

            <ul className="space-y-3.5 flex-1">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.majors")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.universities")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.scholarships")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.opportunities")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-bold text-blue-ink dark:text-white leading-relaxed">
                  {t("features.workshopsDetail")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-bold text-blue-ink dark:text-white leading-relaxed">
                  {t("features.mockTests")}
                </span>
              </li>
            </ul>

            <div className="mt-8 pt-2">
              <Link
                href={{
                  pathname: "/pricing",
                  query: { duration },
                }}
                className="w-full py-3 px-5 rounded-full text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm hover:shadow-md transition-all duration-150 text-center flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer"
              >
                <span>
                  {t("upgradeToPremium")} {activeOption.price}
                </span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* ═════════ CARD 3: PARTNERSHIP ═════════ */}
          <div className="flex flex-col h-full rounded-2xl p-6 sm:p-8 bg-panel border border-sky/25 dark:border-white/10 shadow-sm hover:shadow-md transition-all duration-200">
            <div className="min-h-[36px]">
              <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-sky-deep dark:text-sky-bright tracking-tight">
                {t("partnership")}
              </h3>
            </div>

            <div className="mt-5 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-xl bg-sky/10 dark:bg-sky/15 border border-sky/20 dark:border-white/10 flex items-center justify-center text-sky-deep dark:text-sky-bright mb-2">
                <Handshake className="w-6 h-6" aria-hidden="true" />
              </div>
              <h4 className="font-display font-extrabold text-lg text-blue-ink dark:text-white">
                {t("organization")}
              </h4>
              <p className="text-xs font-semibold text-gray-body dark:text-gray-300 mt-0.5">
                {t("orgPrice")}
              </p>
            </div>

            <hr className="my-5 border-t border-sky/15 dark:border-white/10" />

            <div className="flex flex-col items-center text-center flex-1">
              <div className="w-12 h-12 rounded-xl bg-sky/10 dark:bg-sky/15 border border-sky/20 dark:border-white/10 flex items-center justify-center text-sky-deep dark:text-sky-bright mb-2">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <h4 className="font-display font-extrabold text-lg text-blue-ink dark:text-white">
                {t("mentorPortfolio")}
              </h4>
              <p className="text-xs font-semibold text-gray-body dark:text-gray-300 mt-0.5">
                {t("mentorPrice")}
              </p>
            </div>

            <div className="mt-8 pt-2">
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="w-full py-3 px-5 rounded-full text-sm font-bold border border-sky/30 dark:border-white/15 bg-white hover:bg-sitomo text-blue-ink dark:bg-white/5 dark:hover:bg-white/10 dark:text-white transition-all duration-150 text-center flex items-center justify-center gap-1.5 shadow-xs cursor-pointer active:scale-98"
              >
                <span>{t("partnerWithUs")}</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Link to Full Pricing & FAQ ── */}
        <div className="mt-12 text-center">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-2 text-sm font-bold text-sky-deep hover:text-sky-dark dark:text-sky-bright transition-colors group"
          >
            <span>
              {isKm
                ? "មើលព័ត៌មានលម្អិតអំពីគម្រោងទាំងអស់ ការគាំទ្រស្ថាប័ន និងសំណួរ-ចម្លើយ (FAQ)"
                : "Explore complete plan comparisons, institutional packages & FAQs"}
            </span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      {/* ── Contact Modal for Partnership ── */}
      <ContactModal
        isOpen={contactOpen}
        onClose={() => setContactOpen(false)}
        initialMode="promote"
      />
    </section>
  );
}
