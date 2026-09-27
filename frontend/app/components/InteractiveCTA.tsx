"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, ShieldCheck, Compass, Sparkles } from "lucide-react";
import { Button } from "./ui";

export default function InteractiveCTA() {
  const t = useTranslations("interactiveCTA");

  return (
    <section id="start" className="py-12 sm:py-16 lg:py-20 bg-white dark:bg-background-dark">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-powder via-sitomo/30 to-powder dark:from-slate-900 dark:via-sky-950/40 dark:to-slate-900 border border-sky/30 dark:border-white/10 p-8 sm:p-12 lg:p-16 text-center shadow-sm">
          {/* Subtle Decorative Ambient Glows */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-sky/20 dark:bg-sky-500/10 blur-3xl pointer-events-none" aria-hidden="true" />
          <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 rounded-full bg-sitomo/40 dark:bg-sky-900/20 blur-3xl pointer-events-none" aria-hidden="true" />

          <div className="relative z-10 max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-white/80 dark:bg-slate-800 border border-sky/25 dark:border-white/15 text-sky-deep dark:text-sky-bright shadow-2xs mb-5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Domner — Navigate Your Future</span>
            </div>

            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-blue-ink dark:text-white tracking-tight mb-4 leading-tight">
              {t("title1")} <br />
              <span className="text-[#5B9DA2] dark:text-sky-bright">
                {t("titleHighlight")}
              </span>
            </h2>

            <p className="text-sm sm:text-base text-gray-body dark:text-slate-300 font-medium leading-relaxed max-w-2xl mx-auto mb-8">
              {t("subtitle")}
            </p>

            {/* Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 max-w-2xl mx-auto">
              <Button
                href="/auth/signup"
                size="lg"
                className="w-full sm:w-auto shadow-sm hover:shadow-md"
              >
                <span>{t("createFreeStudentAccount")}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
              <Button
                href="/verify"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                <ShieldCheck className="w-4 h-4 text-sky-deep dark:text-sky-bright" aria-hidden="true" />
                <span>{t("testLinkVerifierTool")}</span>
              </Button>
              <Button
                href="#explorers"
                variant="ghost"
                size="lg"
                className="w-full sm:w-auto"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>{t("browseAllPathways")}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}