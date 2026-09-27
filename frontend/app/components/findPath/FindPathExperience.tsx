"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { ArrowRight, CircleCheck, Clock, Compass, Loader2, ShieldCheck } from "lucide-react";
import { Button, Card } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import {
  clearLegacyProgress,
  clearProgress,
  deleteSavedResult,
  fetchQuestions,
  fetchRecommendation,
  fetchSavedResult,
  FindPathError,
  loadProgress,
  nameKey,
  saveProgress,
  saveResult,
  type Answers,
  type FindPathNames,
  type QuizLocale,
  type QuizQuestions,
  type QuizResult,
  type SavedQuizResult,
  type StoredProgress,
} from "@/app/lib/findPath";
import MembersGate from "./MembersGate";
import QuestionStep from "./QuestionStep";
import ResultsView, { type SaveState } from "./ResultsView";

type Phase = "intro" | "quiz" | "results";

const count = (answers: Answers) => Object.keys(answers).length;

/** `?view=saved` is how the Saved items page opens a student's stored result directly. */
const wantsSavedView = () =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("view") === "saved";

/** Drop the marker so a refresh or a shared link does not carry it. */
const clearViewParam = () => {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("view")) return;
  url.searchParams.delete("view");
  window.history.replaceState(window.history.state, "", url.toString());
};

const isStatus = (err: unknown, status: number) => err instanceof FindPathError && err.status === status;

/**
 * "Find your path" is for members: the questions are only served to a signed-in
 * student. This wrapper decides which of the two things to show — the gate, or
 * the quiz — and gives the quiz a `key` of the account id, so if the signed-in
 * person ever changes (sign out, sign in as someone else) every piece of state
 * is thrown away and nothing can carry over from one account to the next.
 */
export default function FindPathExperience({ names }: { names: FindPathNames }) {
  const t = useTranslations("findPath");
  const { user, loading } = useAuth();

  if (!user) {
    return loading ? (
      <div role="status" className="flex items-center justify-center gap-3 py-24 text-sm font-semibold text-gray-soft">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        {t("quiz.loading")}
      </div>
    ) : (
      <MembersGate />
    );
  }

  return <Quiz key={user.id} userId={user.id} names={names} />;
}

/**
 * The quiz itself: intro, one-question-at-a-time, and results, for one signed-in
 * student. Their half-finished progress is kept in this browser (per account, so
 * a refresh does not lose it and a shared computer does not leak it); their
 * result is saved to their account on request, and appears under Saved items.
 * Answers are ids, never text, so switching language mid-quiz keeps every answer
 * and only the wording is refetched.
 */
function Quiz({ userId, names }: { userId: number; names: FindPathNames }) {
  const locale = useLocale() as QuizLocale;
  const t = useTranslations("findPath");
  const format = useFormatter();

  const [quiz, setQuiz] = useState<QuizQuestions | null>(null);
  const [quizError, setQuizError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  /** The session ended (or never was): the questions were refused. Show the gate. */
  const [needsSignIn, setNeedsSignIn] = useState(false);

  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  /** Half-finished progress found in this browser, offered on the intro screen. */
  const [resumable, setResumable] = useState<StoredProgress | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [result, setResult] = useState<QuizResult | null>(null);
  const [resultState, setResultState] = useState<"idle" | "loading" | "error">("idle");
  /** The result stored on the account, if any. */
  const [savedResult, setSavedResult] = useState<SavedQuizResult | null>(null);
  const [viewingSaved, setViewingSaved] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [forgetting, setForgetting] = useState(false);
  /** An admin changed the questions while this student was partway through. */
  const [stale, setStale] = useState(false);

  const topRef = useRef<HTMLDivElement>(null);
  const firstScroll = useRef(true);
  const hydratedRef = useRef(false);
  /** The saved result was opened on request (`?view=saved`), so local progress must not replace it. */
  const savedViewOpened = useRef(false);

  /**
   * The server refused these answers as not fitting the quiz (a 400): an admin has
   * changed the questions since this student loaded them. Their old answers cannot
   * be scored, so start clean, fetch the new questions, and say why.
   */
  const restartBecauseUpdated = useCallback(() => {
    clearProgress(userId);
    setAnswers({});
    setIndex(0);
    setResumable(null);
    setResult(null);
    setResultState("idle");
    setSaveState("idle");
    setViewingSaved(false);
    setPhase("intro");
    setStale(true);
    setReloadKey((key) => key + 1);
  }, [userId]);

  const showResults = useCallback(
    async (finalAnswers: Answers) => {
      setViewingSaved(false);
      setPhase("results");
      setResultState("loading");
      try {
        setResult(await fetchRecommendation(finalAnswers, locale));
        setResultState("idle");
      } catch (err) {
        if (isStatus(err, 401)) setNeedsSignIn(true);
        else if (isStatus(err, 400)) restartBecauseUpdated();
        else setResultState("error");
      }
    },
    [locale, restartBecauseUpdated]
  );

  /* ── The questions, in the visitor's language ───────────────────────── */
  useEffect(() => {
    let cancelled = false;
    fetchQuestions(locale)
      .then((loaded) => {
        if (cancelled) return;
        setQuiz(loaded);
        setQuizError(false);

        // The first time the questions arrive, pick up where this browser left off.
        // Done here, once the version is known, rather than in an effect of its own.
        if (hydratedRef.current) return;
        hydratedRef.current = true;
        clearLegacyProgress();
        const progress = loadProgress(loaded.version, userId);
        if (progress && count(progress.answers) > 0) {
          setAnswers(progress.answers);
          setIndex(Math.min(Math.max(progress.index, 0), loaded.questions.length - 1));
          if (progress.phase === "results" && count(progress.answers) >= loaded.minAnswers) {
            // Opening the saved result on request wins over showing the unsaved one.
            if (!savedViewOpened.current && !wantsSavedView()) void showResults(progress.answers);
          } else {
            setResumable(progress);
          }
        }
        setHydrated(true);
      })
      .catch((err) => {
        if (cancelled) return;
        if (isStatus(err, 401)) setNeedsSignIn(true);
        else setQuizError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [locale, reloadKey, showResults, userId]);

  /* ── Remember progress as it changes ───────────────────────────────── */
  useEffect(() => {
    if (!quiz || !hydrated || phase === "intro" || viewingSaved) return;
    if (phase === "results" && count(answers) < quiz.minAnswers) return;
    saveProgress({ version: quiz.version, answers, index, phase }, userId);
  }, [quiz, hydrated, phase, answers, index, viewingSaved, userId]);

  /* ── The result stored on the account ──────────────────────────────── */
  useEffect(() => {
    let cancelled = false;
    fetchSavedResult(locale)
      .then((saved) => {
        if (cancelled) return;
        setSavedResult(saved);
        if (wantsSavedView()) {
          clearViewParam();
          if (saved) {
            savedViewOpened.current = true;
            setViewingSaved(true);
            setSaveState("saved");
            setPhase("results");
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (isStatus(err, 401)) setNeedsSignIn(true);
        else setSavedResult(null);
      });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  /* ── The wording of a shown result follows the language switch ─────── */
  useEffect(() => {
    if (phase !== "results" || viewingSaved || !result || result.locale === locale) return;
    if (!quiz || count(answers) < quiz.minAnswers) return;
    let cancelled = false;
    fetchRecommendation(answers, locale)
      .then((fresh) => {
        if (!cancelled) setResult(fresh);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locale, phase, viewingSaved, result, quiz, answers]);

  /* ── Bring the top of the experience into view when the screen changes ── */
  useEffect(() => {
    if (firstScroll.current) {
      firstScroll.current = false;
      return;
    }
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [phase, index]);

  /* ── Actions ──────────────────────────────────────────────────────── */
  const start = () => {
    clearProgress(userId);
    setAnswers({});
    setIndex(0);
    setResumable(null);
    setResult(null);
    setResultState("idle");
    setSaveState("idle");
    setViewingSaved(false);
    setStale(false);
    setPhase("quiz");
  };

  const resume = () => {
    if (!resumable) return;
    setAnswers(resumable.answers);
    setIndex(resumable.index);
    setResumable(null);
    setPhase("quiz");
  };

  const viewSaved = () => {
    setViewingSaved(true);
    setSaveState("saved");
    setPhase("results");
  };

  const save = async () => {
    setSaveState("saving");
    try {
      setSavedResult(await saveResult(answers, locale));
      setSaveState("saved");
    } catch (err) {
      if (isStatus(err, 401)) setNeedsSignIn(true);
      else if (isStatus(err, 400)) restartBecauseUpdated();
      else setSaveState("error");
    }
  };

  const forget = async () => {
    setForgetting(true);
    try {
      await deleteSavedResult();
      setSavedResult(null);
      setSaveState("idle");
      if (viewingSaved) {
        setViewingSaved(false);
        setPhase("intro");
      }
    } catch {
      // Leave it in place; the button is still there to try again.
    } finally {
      setForgetting(false);
    }
  };

  /* ── What to show ─────────────────────────────────────────────────── */
  const shownResult = viewingSaved ? (savedResult?.result ?? null) : result;

  let body: React.ReactNode;

  if (needsSignIn) {
    body = <MembersGate />;
  } else if (!quiz) {
    body = quizError ? (
      <Card className="p-8 text-center">
        <p role="alert" className="text-base font-semibold text-blue-ink">
          {t("quiz.loadError")}
        </p>
        <Button className="mt-5" onClick={() => setReloadKey((key) => key + 1)}>
          {t("quiz.retry")}
        </Button>
      </Card>
    ) : (
      <div role="status" className="flex items-center justify-center gap-3 py-24 text-sm font-semibold text-gray-soft">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        {t("quiz.loading")}
      </div>
    );
  } else if (phase === "quiz") {
    const question = quiz.questions[index];
    const goFrom = (nextAnswers: Answers) => {
      if (index === quiz.questions.length - 1) void showResults(nextAnswers);
      else setIndex(index + 1);
    };
    body = (
      <div className="mx-auto max-w-2xl rounded-2xl border border-sky/15 bg-panel p-5 sm:p-8 shadow-xs">
        <QuestionStep
          question={question}
          index={index}
          total={quiz.questions.length}
          answered={count(answers)}
          minAnswers={quiz.minAnswers}
          selected={answers[question.id]}
          onSelect={(optionId) => setAnswers((current) => ({ ...current, [question.id]: optionId }))}
          onNext={() => goFrom(answers)}
          onSkip={() => {
            const without = { ...answers };
            delete without[question.id];
            setAnswers(without);
            goFrom(without);
          }}
          onBack={() => setIndex(Math.max(index - 1, 0))}
        />
      </div>
    );
  } else if (phase === "results") {
    if (resultState === "loading" && !viewingSaved) {
      body = (
        <div role="status" className="flex items-center justify-center gap-3 py-24 text-sm font-semibold text-gray-soft">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          {t("quiz.resultsLoading")}
        </div>
      );
    } else if (!shownResult) {
      body = (
        <Card className="mx-auto max-w-2xl p-8 text-center">
          <p role="alert" className="text-base font-semibold text-blue-ink">
            {t("quiz.resultsError")}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Button onClick={() => void showResults(answers)}>{t("quiz.retry")}</Button>
            <Button variant="ghost" onClick={start}>
              {t("actions.retake")}
            </Button>
          </div>
        </Card>
      );
    } else {
      body = (
        <ResultsView
          result={shownResult}
          names={names}
          saveState={saveState}
          hasSavedResult={savedResult !== null}
          forgetting={forgetting}
          onSave={() => void save()}
          onForget={() => void forget()}
          onRetake={start}
        />
      );
    }
  } else {
    const topMajor = savedResult?.result.majors[0]?.major.name;
    body = (
      <div className="mx-auto max-w-3xl">
        {stale && (
          <p role="status" className="mb-5 rounded-md border border-momo bg-momo/60 px-4 py-3 text-sm font-semibold text-blue-ink">
            {t("quiz.updated")}
          </p>
        )}
        <section className="rounded-2xl border border-sky/15 bg-panel px-5 py-10 text-center sm:px-10 sm:py-14 shadow-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky/30 bg-sitomo px-3.5 py-1 text-xs font-bold text-sky-deep">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            {t("intro.badge")}
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-blue-ink sm:text-5xl">
            {t("intro.title")}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base font-medium text-gray-body sm:text-lg">
            {t("intro.subtitle", { count: quiz.questions.length })}
          </p>

          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-bold text-gray-body">
            <li className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-sky-deep" aria-hidden="true" />
              {t("intro.factTime")}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-sky-deep" aria-hidden="true" />
              {t("intro.factAccount")}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CircleCheck className="h-4 w-4 text-sky-deep" aria-hidden="true" />
              {t("intro.factNoWrong")}
            </li>
          </ul>

          {resumable ? (
            <div className="mx-auto mt-8 max-w-md rounded-xl border border-sky/25 bg-sitomo p-5">
              <p className="font-display text-lg font-extrabold text-blue-ink">{t("intro.resumeTitle")}</p>
              <p className="mt-1 text-sm font-medium text-gray-body">
                {t("intro.resumeDesc", { answered: count(resumable.answers), total: quiz.questions.length })}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button onClick={resume}>
                  {t("intro.resume")}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
                </Button>
                <Button variant="ghost" onClick={start}>
                  {t("intro.startOver")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-8">
              <Button size="lg" onClick={start}>
                {savedResult ? t("intro.savedRetake") : t("intro.start")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Button>
            </div>
          )}

          <p className="mt-6 text-xs font-medium text-gray-soft">{t("intro.privacy")}</p>
        </section>

        {savedResult && (
          <Card className="mt-5 p-5" accent>
            <p className="font-display text-lg font-extrabold text-blue-ink">{t("intro.savedTitle")}</p>
            <p className="mt-1 text-sm font-medium text-gray-body">
              {t("intro.savedDesc", {
                date: format.dateTime(new Date(savedResult.savedAt), { dateStyle: "medium" }),
                major: topMajor ? (names.majors[nameKey(topMajor)] ?? topMajor) : "—",
              })}
            </p>
            <div className="mt-4">
              <Button variant="secondary" onClick={viewSaved}>
                {t("intro.savedView")}
                <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        )}

        <section className="mt-10" aria-labelledby="find-path-steps">
          <h2 id="find-path-steps" className="mb-4 text-center font-display text-xl font-extrabold text-blue-ink">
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

  return (
    <div ref={topRef} className="mx-auto w-full max-w-4xl scroll-mt-28">
      {body}
    </div>
  );
}
