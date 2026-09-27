import { Link } from "@/src/i18n";
import { getTranslations } from "next-intl/server";
import Footer from "@/app/components/Footer";
import HeroSlider from "@/app/components/HeroSlider";
import OurAchievement from "@/app/components/OurAchievement";
import InformationCheckDemo from "@/app/components/InformationCheckDemo";
import InteractiveCTA from "@/app/components/InteractiveCTA";
import FeaturedWorkshops from "@/app/components/FeaturedWorkshops";
import HomePricingSection from "@/app/components/HomePricingSection";
import MeetOurTeam from "@/app/components/MeetOurTeam";
import AdPopup from "@/app/components/AdPopup";
import { Button } from "@/app/components/ui";
import ScrollReveal from "@/app/components/ScrollReveal";
import { getScholarships, getCampaigns } from "@/app/lib/api.server";
import {
  deadlineState,
  sortByDeadline,
  toScholarshipViews,
  type ScholarshipView,
} from "@/app/lib/adapters";
import WorkshopIcon from "@/app/components/WorkshopIcon";
import {
  Briefcase,
  BookOpen,
  GraduationCap,
  CircleDollarSign,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Building2,
  CalendarCheck,
  RotateCw,
  Link2,
  Zap,
  Sparkles,
} from "lucide-react";

/* ── Data ──────────────────────────────────────────────── */

const STEP_TITLE_KEYS = [
  "stepDiscover",
  "stepSearch",
  "stepEvaluate",
  "stepVerify",
  "stepCompare",
  "stepOrganize",
  "stepDecide",
] as const;

const STEP_DESC_KEYS = [
  "descDiscover",
  "descSearch",
  "descEvaluate",
  "descVerify",
  "descCompare",
  "descOrganize",
  "descDecide",
] as const;

const EXPLORER_ICONS = [Briefcase, BookOpen, GraduationCap, CircleDollarSign, WorkshopIcon] as const;

const EXPLORER_TITLE_KEYS = [
  "careerExplorer",
  "majorExplorer",
  "universityExplorer",
  "scholarshipExplorer",
  "workshopsMentorship",
] as const;

const EXPLORER_DESC_KEYS = [
  "careerExplorerDesc",
  "majorExplorerDesc",
  "universityExplorerDesc",
  "scholarshipExplorerDesc",
  "workshopsMentorshipDesc",
] as const;

const EXPLORER_HREFS = ["/careers", "/majors", "/universities", "/scholarships", "/opportunities"] as const;

const TRUST_ICONS = [RotateCw, Link2, Zap, Sparkles] as const;

const TRUST_TITLE_KEYS = [
  "sevenStepProcess",
  "sourceVerified",
  "realTimeChecking",
  "alwaysFree",
] as const;

const TRUST_DESC_KEYS = [
  "sevenStepProcessDesc",
  "sourceVerifiedDesc",
  "realTimeCheckingDesc",
  "alwaysFreeDesc",
] as const;

const TRUST_ICON_BG = [
  "bg-sky-deep",
  "bg-sky",
  "bg-[#7AB3B7]",
  "bg-sky-deep",
] as const;

/* ── Page ──────────────────────────────────────────────── */

export const revalidate = 60;

async function getClosingSoon(): Promise<ScholarshipView[]> {
  try {
    return sortByDeadline(toScholarshipViews(await getScholarships()))
      .filter((s) => deadlineState(s.deadlineAt).kind === "open")
      .slice(0, 3);
  } catch {
    return [];
  }
}

export default async function Home() {
  const [closingSoon, t, tCommon, campaigns] = await Promise.all([
    getClosingSoon(),
    getTranslations("home"),
    getTranslations("common"),
    getCampaigns(),
  ]);

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-background-dark">
      {/* ── Marketing Campaign Pop-up (Shows when URL has ?campaign=... or ?test_ad=1) ── */}
      <AdPopup
        ads={campaigns}
        countdownSeconds={3}
      />

      {/* ── Hero Slider ────────────────────────────────────── */}
      <HeroSlider />

      {/* ── Our Achievement ────────────────────────────────── */}
      <OurAchievement />

      {/* ── Minimalist Hairline Section Divider ── */}
      <div className="w-full border-t border-sky/15 dark:border-white/5" />

      {/* ── How it works ───────────────────────────────────── */}
      <section id="how-it-works" className="py-20 lg:py-24 bg-white dark:bg-background-dark">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <ScrollReveal direction="up">
          <div className="text-center mb-16 max-w-3xl mx-auto">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-blue-ink dark:text-white tracking-tight">
              {t("howItWorksTitle")}
              <br />
              <span className="text-sky-deep dark:text-sky-bright">{t("howItWorksHighlight")}</span>
            </h2>
          </div>
          </ScrollReveal>

          {/* ── Desktop & Tablet View: Clean Linear Timeline ── */}
          <ScrollReveal direction="up" delay={150}>
          <div className="hidden md:block relative pt-4">
            {/* Minimalist horizontal timeline track */}
            <div className="absolute top-10 left-12 right-12 h-px bg-sky/25 dark:bg-white/10 z-0 pointer-events-none" aria-hidden="true" />

            <div className="grid grid-cols-7 gap-3 relative z-10">
              {STEP_TITLE_KEYS.map((titleKey, i) => (
                <div
                  key={`desktop-${titleKey}`}
                  className="group flex flex-col items-center text-center px-1"
                >
                  <div className="w-12 h-12 rounded-full bg-white dark:bg-slate-900 border border-sky/30 dark:border-white/15 flex items-center justify-center group-hover:border-sky-deep dark:group-hover:border-sky-bright shadow-xs group-hover:shadow-sm transition-all duration-200 shrink-0 mb-3.5 bg-panel">
                    <span className="font-mono text-xs font-bold text-sky-deep dark:text-sky-bright">
                      0{i + 1}
                    </span>
                  </div>

                  <h3 className="font-display text-sm font-bold text-blue-ink dark:text-white group-hover:text-sky-deep dark:group-hover:text-sky-bright transition-colors mb-1.5">
                    {t(titleKey)}
                  </h3>

                  <p className="text-xs text-gray-body dark:text-slate-400 leading-relaxed font-normal">
                    {t(STEP_DESC_KEYS[i])}
                  </p>
                </div>
              ))}
            </div>
          </div>
          </ScrollReveal>

          {/* ── Mobile View: Clean Vertical Timeline ── */}
          <div className="md:hidden relative pl-4 sm:pl-6 space-y-6 max-w-sm mx-auto">
            {/* Minimalist vertical timeline track */}
            <div className="absolute left-8 sm:left-10 top-4 bottom-4 w-px bg-sky/25 dark:bg-white/10 pointer-events-none" aria-hidden="true" />

            {STEP_TITLE_KEYS.map((titleKey, i) => (
              <div key={`mobile-${titleKey}`} className="relative flex items-start gap-4 group">
                <div className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-sky/30 dark:border-white/15 flex items-center justify-center shrink-0 z-10 shadow-xs group-hover:border-sky-deep">
                  <span className="font-mono text-xs font-bold text-sky-deep dark:text-sky-bright">
                    0{i + 1}
                  </span>
                </div>
                <div className="flex-1 pt-0.5">
                  <h3 className="font-display text-sm font-bold text-blue-ink dark:text-white group-hover:text-sky-deep transition-colors mb-0.5">
                    {t(titleKey)}
                  </h3>
                  <p className="text-xs text-gray-body dark:text-slate-400 leading-relaxed font-normal">
                    {t(STEP_DESC_KEYS[i])}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Five Explorers ─────────────────────────────────── */}
      <section id="explorers" className="py-20 lg:py-24 bg-powder/35 dark:bg-slate-900/30 border-t border-b border-sky/15 dark:border-white/5 scroll-mt-20">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <ScrollReveal direction="up">
          <div className="text-center mb-14 max-w-2xl mx-auto">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-blue-ink dark:text-white tracking-tight">
              {t("explorersTitle")}
            </h2>
            <p className="text-sm sm:text-base text-gray-body dark:text-slate-400 mt-3 font-medium">
              {t("explorersSubtitle")}
            </p>
          </div>
          </ScrollReveal>

          <ScrollReveal direction="up" delay={150}>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-4.5 lg:gap-5">
            {EXPLORER_TITLE_KEYS.map((titleKey, i) => {
              const Icon = EXPLORER_ICONS[i];
              return (
                <Link
                  key={titleKey}
                  href={EXPLORER_HREFS[i]}
                  className="group flex flex-col items-center text-center rounded-2xl bg-white dark:bg-panel p-5 sm:p-5 lg:p-6 border border-sky/15 dark:border-white/10 hover:border-sky-deep dark:hover:border-sky-bright shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 ease-out cursor-pointer h-full"
                >
                  <div className="w-13 h-13 sm:w-12 sm:h-12 md:w-13 md:h-13 lg:w-14 lg:h-14 rounded-2xl bg-sky/10 dark:bg-sky/15 text-sky-deep dark:text-sky-bright border border-sky/20 dark:border-white/10 flex items-center justify-center mb-3 sm:mb-3.5 md:mb-4 lg:mb-5 shrink-0 group-hover:scale-105 transition-transform duration-200 ease-out shadow-xs">
                    <Icon className="w-6 h-6 sm:w-6 sm:h-6 md:w-6.5 md:h-6.5 lg:w-7 lg:h-7" strokeWidth={2} aria-hidden="true" />
                  </div>

                  <h3 className="font-display text-sm sm:text-xs md:text-sm lg:text-base font-extrabold text-blue-ink dark:text-white uppercase tracking-wider group-hover:text-sky-deep dark:group-hover:text-sky-bright transition-colors mb-2 text-center">
                    {t(titleKey)}
                  </h3>

                  <p className="text-xs sm:text-xs md:text-xs lg:text-sm text-gray-body dark:text-slate-400 leading-relaxed font-normal text-center mb-4 flex-1">
                    {t(EXPLORER_DESC_KEYS[i])}
                  </p>

                  <div className="mt-auto pt-3 border-t border-sky/10 dark:border-white/5 w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-sky-deep dark:text-sky-bright group-hover:text-blue-ink dark:group-hover:text-white transition-colors duration-200">
                    <span>{tCommon("viewMore")}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Featured Workshops ──────────────────────────────── */}
      <FeaturedWorkshops />

      {/* ── Information Check ──────────────────────────────── */}
      <section className="py-20 lg:py-24 bg-powder/50 dark:bg-slate-900/60 border-t border-b border-sky/15 dark:border-white/5 scroll-mt-20" id="verification">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <ScrollReveal direction="left" className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-sky/10 dark:bg-sky/15 px-3.5 py-1 text-xs font-semibold text-sky-deep dark:text-sky-bright border border-sky/20 dark:border-white/10 mb-4">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                  <span>{t("dmilBadge")}</span>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold text-blue-ink dark:text-white tracking-tight mb-4 leading-tight">
                  {t("infoCheckTitle")} <br />
                  <span className="text-[#5B9DA2] dark:text-sky-bright">{t("infoCheckHighlight")}</span>
                </h2>

                <p className="text-gray-body dark:text-slate-300 leading-relaxed mb-6 font-medium text-sm sm:text-base">
                  {t("infoCheckDescription")}
                </p>

                <div className="space-y-3 mb-6">
                  <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-sky/15 dark:border-white/10 shadow-xs hover:border-sky/35 dark:hover:border-sky-bright/40 transition-colors">
                    <div className="w-9 h-9 rounded-xl bg-sky/10 dark:bg-sky/15 flex items-center justify-center text-sky-deep dark:text-sky-bright shrink-0 mt-0.5 border border-sky/20 dark:border-white/10">
                      <Building2 className="w-4.5 h-4.5" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-blue-ink dark:text-white">
                        {t("officialInstitutionMatching")}
                      </h4>
                      <p className="text-xs text-gray-body dark:text-slate-400 mt-0.5 leading-relaxed">
                        {t("officialInstitutionMatchingDesc")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-sky/15 dark:border-white/10 shadow-xs hover:border-sky/35 dark:hover:border-sky-bright/40 transition-colors">
                    <div className="w-9 h-9 rounded-xl bg-sky/10 dark:bg-sky/15 flex items-center justify-center text-sky-deep dark:text-sky-bright shrink-0 mt-0.5 border border-sky/20 dark:border-white/10">
                      <CalendarCheck className="w-4.5 h-4.5" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-blue-ink dark:text-white">
                        {t("auditedLiveDeadlines")}
                      </h4>
                      <p className="text-xs text-gray-body dark:text-slate-400 mt-0.5 leading-relaxed">
                        {t("auditedLiveDeadlinesDesc")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-sky/15 dark:border-white/10 shadow-xs hover:border-sky/35 dark:hover:border-sky-bright/40 transition-colors">
                    <div className="w-9 h-9 rounded-xl bg-sky/10 dark:bg-sky/15 flex items-center justify-center text-sky-deep dark:text-sky-bright shrink-0 mt-0.5 border border-sky/20 dark:border-white/10">
                      <ShieldAlert className="w-4.5 h-4.5 text-sky-deep dark:text-sky-bright" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-display text-sm font-bold text-blue-ink dark:text-white">
                        {t("scamDiscrepancyAlerts")}
                      </h4>
                      <p className="text-xs text-gray-body dark:text-slate-400 mt-0.5 leading-relaxed">
                        {t("scamDiscrepancyAlertsDesc")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Button href="/verify" size="lg" className="rounded-full shadow-sm hover:shadow-md transition-all">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>{t("openLinkVerifierTool")}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="right" delay={150} className="lg:col-span-6 flex flex-col">
              <InformationCheckDemo className="h-full" />
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ── Trust tiles ────────────────────────────────────── */}
      <section className="py-20 lg:py-28 bg-powder dark:bg-slate-900/40">
        <div className="max-w-6xl mx-auto px-6 lg:px-8">
          <ScrollReveal direction="up">
          <div className="text-center mb-14">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-blue-ink dark:text-white tracking-tight">
              {t("trustTitle")}
            </h2>
            <p className="mt-3 text-gray-body dark:text-slate-400 max-w-md mx-auto font-medium">
              {t("trustSubtitle")}
            </p>
          </div>
          </ScrollReveal>

          <ScrollReveal direction="up" delay={150}>
          <div className="mt-2 rounded-2xl border border-sky/15 dark:border-white/10 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-shadow">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 divide-y divide-sky/15 dark:divide-white/10 sm:divide-y-0 sm:divide-x sm:divide-sky/15 sm:dark:divide-white/10">
              {TRUST_TITLE_KEYS.map((titleKey, i) => {
                const Icon = TRUST_ICONS[i];
                const descKey = TRUST_DESC_KEYS[i];
                return (
                  <div key={titleKey} className="flex flex-col p-6 hover:bg-sky/5 dark:hover:bg-white/5 transition-colors">
                    <div
                      className={`w-11 h-11 rounded-xl ${TRUST_ICON_BG[i]} text-white flex items-center justify-center mb-4 shrink-0 shadow-xs`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
                    </div>

                    <h3 className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#5B9DA2] dark:text-sky-bright mb-2">
                      {t(titleKey)}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-gray-body dark:text-slate-300 leading-relaxed font-medium">
                      {t(descKey)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Minimalist Hairline Section Divider ── */}
      <div className="w-full border-t border-sky/15 dark:border-white/5" />

      {/* ── Pricing & Plans ─────────────────────────────────── */}
      <HomePricingSection />

      {/* ── Minimalist Hairline Section Divider ── */}
      <div className="w-full border-t border-sky/15 dark:border-white/5" />

      {/* ── Meet Our Team ───────────────────────────────────── */}
      <MeetOurTeam />

      {/* ── Minimalist Hairline Section Divider ── */}
      <div className="w-full border-t border-sky/15 dark:border-white/5" />

      {/* ── Interactive CTA ────────────────────────────────── */}
      <InteractiveCTA />

      {/* ── Footer ─────────────────────────────────────────── */}
      <Footer />
    </div>
  );
}