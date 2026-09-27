"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, Bookmark, Compass, Lock } from "lucide-react";
import { Button } from "@/app/components/ui";

/**
 * What someone who is not signed in sees instead of the quiz.
 *
 * "Find your path" is a feature of having an account: the questions are only
 * served to signed-in students, and a result is saved against the account. This
 * screen says so plainly, shows what they would get, and offers the two ways in.
 * Signing in brings them straight back here.
 */
export default function MembersGate() {
  const t = useTranslations("findPath");

  return (
    <div className="mx-auto max-w-3xl">
      <section className="rounded-2xl border border-sky/15 bg-panel px-5 py-10 text-center sm:px-10 sm:py-14 shadow-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky/30 bg-sitomo px-3.5 py-1 text-xs font-bold text-sky-deep">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          {t("intro.badge")}
        </span>

        <span
          aria-hidden="true"
          className="mx-auto mt-6 flex h-16 w-16 items-center justify-center rounded-full border border-sky/25 bg-sitomo/60 text-sky-deep"
        >
          <Lock className="h-8 w-8" strokeWidth={1.75} />
        </span>

        <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-blue-ink sm:text-4xl">
          {t("gate.title")}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base font-medium text-gray-body sm:text-lg">{t("gate.body")}</p>

        <p className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-gray-body">
          <Bookmark className="h-4 w-4 text-sky-deep" aria-hidden="true" />
          {t("gate.savedNote")}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" href="/auth/signup">
            {t("gate.signUp")}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Button>
          <Button size="lg" variant="secondary" href="/auth/signin?next=/find-your-path">
            {t("gate.signIn")}
          </Button>
        </div>
      </section>

      <section className="mt-10" aria-labelledby="find-path-gate-steps">
        <h2 id="find-path-gate-steps" className="mb-4 text-center font-display text-xl font-extrabold text-blue-ink">
          {t("intro.stepsTitle")}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {(["step1", "step2", "step3"] as const).map((step, i) => (
            <li key={step} className="rounded-2xl border border-sky/15 bg-panel p-5 shadow-xs">
              <span
                aria-hidden="true"
                className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-sitomo font-display text-sm font-extrabold text-sky-deep"
              >
                {i + 1}
              </span>
              <p className="text-base font-extrabold text-blue-ink">{t(`intro.${step}Title`)}</p>
              <p className="mt-1 text-sm font-medium text-gray-body">{t(`intro.${step}Body`)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
