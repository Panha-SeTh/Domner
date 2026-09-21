"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/src/i18n";
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  Building2,
  CircleCheck,
  Coins,
  GraduationCap,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card } from "@/app/components/ui";
import type { BadgeTone } from "@/app/components/ui";
import {
  nameKey,
  type Block,
  type FindPathNames,
  type MatchLevel,
  type Note,
  type QuizResult,
  type Recommendation,
} from "@/app/lib/findPath";

export type SaveState = "idle" | "saving" | "saved" | "error";

interface ResultsViewProps {
  result: QuizResult;
  names: FindPathNames;
  saveState: SaveState;
  /** The student already has a result stored on their account. */
  hasSavedResult: boolean;
  forgetting: boolean;
  onSave: () => void;
  onForget: () => void;
  onRetake: () => void;
}

const MATCH_TONE: Record<MatchLevel, BadgeTone> = { strong: "green", good: "teal", possible: "cream" };
const MATCH_LABEL: Record<MatchLevel, "matchStrong" | "matchGood" | "matchPossible"> = {
  strong: "matchStrong",
  good: "matchGood",
  possible: "matchPossible",
};
const NOTE_LABEL: Record<Note, "noteClose" | "noteLowSignal" | "noteNoMatches"> = {
  close_match: "noteClose",
  low_signal: "noteLowSignal",
  no_matches: "noteNoMatches",
};

export default function ResultsView({
  result,
  names,
  saveState,
  hasSavedResult,
  forgetting,
  onSave,
  onForget,
  onRetake,
}: ResultsViewProps) {
  const t = useTranslations("findPath");
  const isEmpty = result.majors.length === 0;

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-blue-ink tracking-tight">
          {t("results.title")}
        </h1>
        {!isEmpty && <p className="mt-2 text-base font-medium text-gray-body">{t("results.subtitle")}</p>}
      </header>

      {result.notes.map((note) => (
        <p
          key={note}
          role="status"
          className="mb-4 rounded-md border border-momo bg-momo/60 px-4 py-3 text-sm font-semibold text-blue-ink"
        >
          {t(`results.${NOTE_LABEL[note]}`)}
        </p>
      ))}

      {!isEmpty && (
        <ol className="space-y-5">
          {result.majors.map((recommendation, i) => (
            <li key={recommendation.major.id}>
              <MajorCard rank={i + 1} recommendation={recommendation} sections={result.sections} names={names} />
            </li>
          ))}
        </ol>
      )}

      <Card className="mt-8 p-5">
        <SaveArea
          saveState={saveState}
          hasSavedResult={hasSavedResult}
          forgetting={forgetting}
          onSave={onSave}
          onForget={onForget}
          disabled={isEmpty}
        />
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-sky/15 pt-4">
          <Button variant="secondary" onClick={onRetake}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t("actions.retake")}
          </Button>
          <Button variant="ghost" href="/majors">
            {t("actions.browseMajors")}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Button>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function SaveArea({
  saveState,
  hasSavedResult,
  forgetting,
  onSave,
  onForget,
  disabled,
}: {
  saveState: SaveState;
  hasSavedResult: boolean;
  forgetting: boolean;
  onSave: () => void;
  onForget: () => void;
  disabled: boolean;
}) {
  const t = useTranslations("findPath.actions");

  // Nothing worth saving, and no saved result to manage.
  if (disabled && !hasSavedResult) return null;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {saveState === "saved" ? (
        <div className="flex items-start gap-2 text-sm font-semibold text-emerald-700">
          <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div role="status">
            <p>{t("saved")}</p>
            <p className="font-medium text-gray-soft">{t("savedNote")}</p>
          </div>
        </div>
      ) : (
        !disabled && (
          <Button onClick={onSave} loading={saveState === "saving"}>
            {saveState === "saving" ? t("saving") : t("save")}
          </Button>
        )
      )}

      {saveState === "saved" && (
        <Button variant="secondary" href="/saved">
          <Bookmark className="h-4 w-4" aria-hidden="true" />
          {t("viewSaved")}
        </Button>
      )}

      {hasSavedResult && (
        <Button variant="ghost" onClick={onForget} disabled={forgetting}>
          {forgetting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
          {forgetting ? t("forgetting") : t("forget")}
        </Button>
      )}

      {saveState === "error" && (
        <p role="alert" className="w-full text-sm font-semibold text-rose-700">
          {t("saveError")}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MajorCard({
  rank,
  recommendation,
  sections,
  names,
}: {
  rank: number;
  recommendation: Recommendation;
  sections: Block[];
  names: FindPathNames;
}) {
  const t = useTranslations("findPath.results");
  const { major, match, reasons } = recommendation;

  const name = names.majors[nameKey(major.name)] ?? major.name;
  const field = names.fields[major.field] ?? major.field;
  const because = reasons.length > 0 ? t("because", { reasons: reasons.map((r) => r.text).join(t("joiner")) }) : null;

  // "majors" is this card; the other blocks follow in the order the backend chose.
  const blocks = sections.filter((block) => block !== "majors");

  return (
    <Card accent={rank === 1}>
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sitomo font-display text-lg font-extrabold text-sky-deep"
          >
            {rank}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-blue-ink">
                <Link href={`/majors/${major.id}`} className="hover:text-sky-deep transition-colors">
                  {name}
                </Link>
              </h2>
              <Badge tone={MATCH_TONE[match]}>{t(MATCH_LABEL[match])}</Badge>
            </div>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-gray-soft">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              {field}
            </p>
            {because && <p className="mt-3 text-base font-medium text-gray-body">{because}</p>}
          </div>
        </div>

        <div className="mt-5 space-y-5">
          {blocks.map((block) => {
            if (block === "careers") return <CareersBlock key={block} recommendation={recommendation} names={names} />;
            if (block === "universities") return <UniversitiesBlock key={block} recommendation={recommendation} names={names} />;
            if (block === "scholarships") return <ScholarshipsBlock key={block} recommendation={recommendation} />;
            return null;
          })}
        </div>

        <div className="mt-5">
          <Button variant="outline" size="sm" href={`/majors/${major.id}`}>
            {t("viewMajor")}
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

function BlockHeading({ icon: Icon, children }: { icon: typeof Briefcase; children: React.ReactNode }) {
  return (
    <h3 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-blue-ink">
      <Icon className="h-4 w-4 text-sky-deep" aria-hidden="true" />
      {children}
    </h3>
  );
}

const rowLink =
  "font-bold text-blue-ink hover:text-sky-deep transition-colors";

function CareersBlock({ recommendation, names }: { recommendation: Recommendation; names: FindPathNames }) {
  const t = useTranslations("findPath.results");
  if (recommendation.careers.length === 0) return null;
  return (
    <section aria-label={t("careers")}>
      <BlockHeading icon={Briefcase}>{t("careers")}</BlockHeading>
      <ul className="flex flex-wrap gap-2">
        {recommendation.careers.map((career) => (
          <li key={career.id}>
            <Link
              href={`/careers/${career.id}`}
              className="inline-flex rounded-full border border-sky/25 bg-sitomo px-3 py-1.5 text-sm font-bold text-blue-ink transition-colors hover:border-sky-deep hover:text-sky-deep"
            >
              {names.careers[nameKey(career.title)] ?? career.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UniversitiesBlock({ recommendation, names }: { recommendation: Recommendation; names: FindPathNames }) {
  const t = useTranslations("findPath.results");
  if (recommendation.universities.length === 0) return null;
  return (
    <section aria-label={t("universities")}>
      <BlockHeading icon={Building2}>{t("universities")}</BlockHeading>
      <ul className="divide-y divide-sky/15 rounded-md border border-sky/15">
        {recommendation.universities.map((university) => (
          <li key={university.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 py-2.5">
            <div className="min-w-0">
              <Link href={`/universities/${university.slug ?? university.id}`} className={rowLink}>
                {(university.slug && names.universities[university.slug]) || university.name}
              </Link>
              {university.tuitionRange && (
                <p className="text-xs font-medium text-gray-soft">{university.tuitionRange}</p>
              )}
            </div>
            {university.withinBudget === true && <Badge tone="green">{t("withinBudget")}</Badge>}
            {university.withinBudget === false && <Badge tone="slate">{t("aboveBudget")}</Badge>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ScholarshipsBlock({ recommendation }: { recommendation: Recommendation }) {
  const t = useTranslations("findPath.results");
  const format = useFormatter();
  if (recommendation.scholarships.length === 0) return null;
  return (
    <section aria-label={t("scholarships")}>
      <BlockHeading icon={Coins}>{t("scholarships")}</BlockHeading>
      <ul className="divide-y divide-sky/15 rounded-md border border-sky/15">
        {recommendation.scholarships.map((scholarship) => (
          <li key={scholarship.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3.5 py-2.5">
            <div className="min-w-0">
              <Link href={`/scholarships/${scholarship.id}`} className={rowLink}>
                {scholarship.title}
              </Link>
              {scholarship.provider && <p className="text-xs font-medium text-gray-soft">{scholarship.provider}</p>}
            </div>
            {scholarship.closed ? (
              <Badge tone="red">{t("closed")}</Badge>
            ) : scholarship.deadline ? (
              <span className="text-xs font-bold text-gray-body">
                {t("deadline", { date: format.dateTime(new Date(scholarship.deadline), { dateStyle: "medium" }) })}
              </span>
            ) : (
              <Badge tone="teal">{t("open")}</Badge>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
