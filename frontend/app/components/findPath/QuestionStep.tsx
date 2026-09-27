"use client";

import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/app/components/ui";
import type { QuizQuestion } from "@/app/lib/findPath";

interface QuestionStepProps {
  question: QuizQuestion;
  /** 0-based position, and how many questions there are. */
  index: number;
  total: number;
  /** How many have an answer so far (this one included, if chosen). */
  answered: number;
  minAnswers: number;
  selected: string | undefined;
  onSelect: (optionId: string) => void;
  onNext: () => void;
  onSkip: () => void;
  onBack: () => void;
}

/**
 * One question on its own screen.
 *
 * The options are real radio inputs, visually hidden and styled through their
 * sibling, so arrow keys, Tab, Space and screen readers all behave the way they
 * do for any radio group without any extra scripting. Choosing an answer does
 * not advance by itself: a misclick on a phone should be fixable, and moving on
 * unasked is disorienting for keyboard and screen-reader users.
 */
export default function QuestionStep({
  question,
  index,
  total,
  answered,
  minAnswers,
  selected,
  onSelect,
  onNext,
  onSkip,
  onBack,
}: QuestionStepProps) {
  const t = useTranslations("findPath.quiz");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();

  const isLast = index === total - 1;
  const canFinish = answered >= minAnswers;
  // On the last question, going forward means finishing — which needs enough answers.
  const blocked = isLast && !canFinish;

  // Move focus to the new question so keyboard and screen-reader users land on it.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [question.id]);

  return (
    <div>
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3 text-xs font-bold text-gray-soft mb-2">
          <span aria-live="polite">{t("progress", { current: index + 1, total })}</span>
          <span>{t("answeredCount", { count: answered })}</span>
        </div>
        <div
          role="progressbar"
          aria-label={t("progress", { current: index + 1, total })}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
          className="h-2 rounded-full bg-sky/15 overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-sky-deep transition-[width] duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </div>
      </div>

      <p className="text-xs font-extrabold uppercase tracking-wider text-sky-deep mb-2">
        {t(`sections.${question.section}`)}
      </p>

      <div role="radiogroup" aria-labelledby={headingId}>
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-2xl sm:text-3xl font-extrabold text-blue-ink tracking-tight leading-snug mb-6 outline-none"
        >
          {question.text}
        </h2>

        <div className="grid gap-3">
          {question.options.map((option) => {
            const checked = selected === option.id;
            return (
              <label key={option.id} className="block cursor-pointer">
                <input
                  type="radio"
                  name={`question-${question.id}`}
                  value={option.id}
                  checked={checked}
                  onChange={() => onSelect(option.id)}
                  className="peer sr-only"
                />
                <span
                  className="flex items-center gap-3 rounded-2xl border border-sky/25 bg-panel px-4 py-3.5 text-base font-semibold text-blue-ink transition-colors duration-150 hover:border-sky peer-checked:border-sky-deep peer-checked:bg-sitomo peer-focus-visible:ring-2 peer-focus-visible:ring-sky-deep peer-focus-visible:ring-offset-2"
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      checked ? "border-sky-deep bg-sky-deep text-white" : "border-sky/40"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <span>{option.text}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {blocked && (
        <p role="status" className="mt-5 rounded-md border border-momo bg-momo/60 px-4 py-3 text-sm font-semibold text-blue-ink">
          {t("notEnough", { min: minAnswers, answered })}
        </p>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack} disabled={index === 0}>
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          {t("back")}
        </Button>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" onClick={onSkip} disabled={blocked}>
            {t("skip")}
          </Button>
          <Button onClick={onNext} disabled={!selected || blocked}>
            {isLast ? t("finish") : t("next")}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
