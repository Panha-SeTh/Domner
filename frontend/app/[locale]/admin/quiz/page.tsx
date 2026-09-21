"use client";

import { useState } from "react";
import { Link } from "@/src/i18n";
import { Archive, ArchiveRestore, ChevronDown, ChevronUp, ExternalLink, Pencil, Plus, RotateCcw } from "lucide-react";
import {
  Callout,
  ConfirmDialog,
  ErrorBox,
  Loading,
  PageHeader,
  Segments,
  Tag,
  Toolbar,
  btnGhost,
  btnPrimary,
  btnSecondary,
  useAdminLoad,
} from "../ui";
import QuestionEditor from "./QuestionEditor";
import {
  AdminQuizError,
  archiveQuestion,
  fetchAdminQuiz,
  reorderQuestions,
  resetQuizDefaults,
  restoreQuestion,
  type AdminQuestion,
  type QuizSection,
} from "@/app/lib/adminQuiz";

const SECTION_SHORT: Record<QuizSection, string> = {
  "about-you": "About you",
  interests: "Interests",
  style: "Work style",
  future: "Future",
};

type Confirm = { kind: "archive"; question: AdminQuestion } | { kind: "reset" } | null;

/**
 * Admin: the "find your path" quiz questions.
 *
 * The sixteen built-in questions are the defaults; everything here can be edited,
 * reordered, removed or added to. "Removing" archives, so it can be undone, and
 * saved answers students already gave are never destroyed. Changes reach
 * students immediately.
 */
export default function AdminQuizPage() {
  const { data, error, loading, reload } = useAdminLoad(fetchAdminQuiz);
  const [view, setView] = useState<"active" | "archived">("active");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error || "Could not load the quiz"} onRetry={() => void reload()} />;

  const active = data.questions.filter((q) => q.archived_at === null);
  const archived = data.questions.filter((q) => q.archived_at !== null);
  const minActive = data.meta.limits.minActiveQuestions;
  const shown = view === "active" ? active : archived;

  /** Runs one change, then refreshes the list. A refusal (409, 400…) is shown, not thrown. */
  async function run(change: () => Promise<unknown>, done: string) {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      await change();
      await reload();
      setNotice(done);
    } catch (err) {
      setProblem(err instanceof AdminQuizError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const move = (question: AdminQuestion, direction: -1 | 1) => {
    const ids = active.map((q) => q.id);
    const from = ids.indexOf(question.id);
    const to = from + direction;
    if (to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    void run(() => reorderQuestions(ids), "Order saved.");
  };

  const finishEditing = (message: string) => {
    setEditing(null);
    void reload().then(() => setNotice(message));
  };

  return (
    <div>
      <PageHeader
        title="Find-your-path quiz"
        description="The questions students answer to get matched with majors, careers, universities and scholarships. The sixteen built-in questions are the defaults — edit, reorder, remove or add to them."
        aside="Changes reach students straight away."
      />

      <div className="mb-5">
        <Callout title="How the scoring works">
          Each answer adds points (1–3) to the kinds of interest it suggests. A major&apos;s score is how closely its
          profile matches a student&apos;s points, so any mix of questions works. An answer can also set a
          <em> preference</em> — budget, life stage, job priority, outlook or scholarship need — which reorders results
          without changing which majors match. The interest kinds and preference types are fixed; wording, order and
          scoring are yours to change.
        </Callout>
      </div>

      <Toolbar>
        <Segments
          value={view}
          onChange={setView}
          options={[
            { value: "active", label: "In the quiz", count: active.length },
            { value: "archived", label: "Removed", count: archived.length },
          ]}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Link href="/find-your-path" target="_blank" className={btnSecondary}>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Preview the quiz
          </Link>
          <button type="button" className={btnSecondary} onClick={() => setConfirm({ kind: "reset" })} disabled={busy}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to defaults
          </button>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              setView("active");
              setEditing("new");
            }}
            disabled={busy || editing === "new"}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add question
          </button>
        </div>
      </Toolbar>

      {problem && (
        <p role="alert" className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {problem}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          {notice}
        </p>
      )}

      {editing === "new" && (
        <div className="mb-4">
          <QuestionEditor
            question={null}
            meta={data.meta}
            onCancel={() => setEditing(null)}
            onSaved={() => finishEditing("Question added. Students can see it now.")}
          />
        </div>
      )}

      {shown.length === 0 ? (
        <p className="rounded-lg border border-sky/15 bg-white px-4 py-10 text-center text-sm font-medium text-gray-soft">
          {view === "active" ? "No questions in the quiz." : "Nothing has been removed."}
        </p>
      ) : (
        <ol className="grid gap-3">
          {shown.map((question, index) => (
            <li key={question.id}>
              {editing === question.id ? (
                <QuestionEditor
                  question={question}
                  meta={data.meta}
                  onCancel={() => setEditing(null)}
                  onSaved={() => finishEditing("Question saved.")}
                />
              ) : (
                <div className="flex flex-col gap-3 rounded-lg border border-sky/15 bg-white p-3.5 sm:flex-row sm:items-start">
                  <span
                    aria-hidden="true"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sitomo text-xs font-extrabold text-sky-deep"
                  >
                    {view === "active" ? index + 1 : "–"}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <Tag tone="accent">{SECTION_SHORT[question.section]}</Tag>
                      {question.is_default ? <Tag>Built-in</Tag> : <Tag tone="green">Added</Tag>}
                      {!question.text_km && <Tag tone="amber">No Khmer yet</Tag>}
                      <span className="text-[11px] text-gray-soft">{question.options.length} answers</span>
                    </div>
                    <p className="font-bold text-blue-ink">{question.text_en}</p>
                    {question.text_km && (
                      <p className="mt-0.5 text-xs text-gray-body" lang="km">
                        {question.text_km}
                      </p>
                    )}
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {question.options.map((option) => (
                        <li key={option.id} className="rounded-full border border-sky/20 bg-powder/60 px-2 py-0.5 text-[11px] font-medium text-gray-body">
                          {option.text_en}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1 sm:justify-end">
                    {view === "active" && (
                      <>
                        <button type="button" className={btnGhost} onClick={() => move(question, -1)} disabled={busy || index === 0} aria-label={`Move question ${index + 1} up`}>
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button type="button" className={btnGhost} onClick={() => move(question, 1)} disabled={busy || index === active.length - 1} aria-label={`Move question ${index + 1} down`}>
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                    <button type="button" className={btnGhost} onClick={() => setEditing(question.id)} disabled={busy}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    {view === "active" ? (
                      <button
                        type="button"
                        className={btnGhost}
                        onClick={() => setConfirm({ kind: "archive", question })}
                        disabled={busy || active.length <= minActive}
                        title={active.length <= minActive ? `The quiz needs at least ${minActive} questions` : "Remove from the quiz"}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    ) : (
                      <button type="button" className={btnGhost} onClick={() => void run(() => restoreQuestion(question.id), "Question restored.")} disabled={busy}>
                        <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                        Restore
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      {view === "active" && active.length <= minActive && (
        <p className="mt-4 text-xs text-gray-soft">
          The quiz needs at least {minActive} questions, so removing is switched off until you add more.
        </p>
      )}

      <ConfirmDialog
        open={confirm?.kind === "archive"}
        title="Remove this question from the quiz?"
        description={
          confirm?.kind === "archive" ? (
            <>
              “{confirm.question.text_en}” will stop being asked. Answers students already gave to it are ignored, not
              deleted, and you can restore it any time from “Removed”.
            </>
          ) : undefined
        }
        confirmLabel="Remove question"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind !== "archive") return;
          const { question } = confirm;
          setConfirm(null);
          void run(() => archiveQuestion(question.id), "Question removed. You can restore it from “Removed”.");
        }}
      />

      <ConfirmDialog
        open={confirm?.kind === "reset"}
        title="Restore the built-in questions?"
        description="The sixteen built-in questions go back exactly as they shipped — wording, answers, scoring and order — and any you removed come back. Edits you made to them are lost. Questions you added are kept, after the built-in ones."
        confirmLabel="Restore built-in questions"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          void run(resetQuizDefaults, "The built-in questions are back as shipped.");
        }}
      />
    </div>
  );
}
