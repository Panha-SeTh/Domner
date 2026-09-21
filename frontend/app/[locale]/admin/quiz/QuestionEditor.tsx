"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Lock, Plus, Trash2 } from "lucide-react";
import { Field, Tag, btnGhost, btnPrimary, btnSecondary, inputClass, selectClass } from "../ui";
import {
  AdminQuizError,
  PREFERENCE_LABELS,
  TAG_LABELS,
  createQuestion,
  updateQuestion,
  type AdminQuestion,
  type EditorMeta,
  type Preference,
  type QuestionInput,
  type QuizSection,
  type QuizTag,
} from "@/app/lib/adminQuiz";

/** What each section of the quiz is for, so "Section" is a choice someone can make. */
const SECTION_LABELS: Record<QuizSection, string> = {
  "about-you": "About you (life stage, priorities, budget)",
  interests: "Interests (what they enjoy)",
  style: "Strengths and work style",
  future: "Future (pay, stability, scholarships)",
};

const PREFERENCE_KINDS = ["level", "priority", "outlook", "scholarship", "budgetCapUsd"] as const;

interface OptionForm {
  /** Stable React key: an option's id can be edited while it is new. */
  key: string;
  /** New options can still choose an id; saved ones cannot, because answers are stored under it. */
  isNew: boolean;
  /** Once someone edits the id by hand, stop generating it from the text. */
  idTouched: boolean;
  id: string;
  text_en: string;
  text_km: string;
  points: Record<QuizTag, number>;
  because_en: string;
  because_km: string;
  preference: Preference | null;
}

const emptyPoints = (tags: QuizTag[]) => Object.fromEntries(tags.map((t) => [t, 0])) as Record<QuizTag, number>;

let keyCounter = 0;
const nextKey = () => `option-${++keyCounter}`;

/** "Gardening & plants" -> "gardening_plants" */
const slug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "option";

const uniqueId = (base: string, taken: Set<string>) => {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, 36)}_${n}`;
    if (!taken.has(candidate)) return candidate;
  }
};

const fromQuestion = (question: AdminQuestion, tags: QuizTag[]): OptionForm[] =>
  question.options.map((o) => ({
    key: nextKey(),
    isNew: false,
    idTouched: true,
    id: o.id,
    text_en: o.text_en,
    text_km: o.text_km ?? "",
    points: { ...emptyPoints(tags), ...o.points } as Record<QuizTag, number>,
    because_en: o.because_en ?? "",
    because_km: o.because_km ?? "",
    preference: o.preference,
  }));

const blankOption = (tags: QuizTag[]): OptionForm => ({
  key: nextKey(),
  isNew: true,
  idTouched: false,
  id: "",
  text_en: "",
  text_km: "",
  points: emptyPoints(tags),
  because_en: "",
  because_km: "",
  preference: null,
});

/**
 * The form for one question and all its options.
 *
 * What can be edited is what the scoring code leaves open: wording, order, and
 * which of the eight interest tags an option scores. The tags themselves and
 * the five kinds of preference are chosen from lists, because the major profiles
 * and the result page are written against them.
 */
export default function QuestionEditor({
  question,
  meta,
  onSaved,
  onCancel,
}: {
  /** null when adding a new question. */
  question: AdminQuestion | null;
  meta: EditorMeta;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const tags = meta.tags;
  const [section, setSection] = useState<QuizSection>(question?.section ?? "interests");
  const [textEn, setTextEn] = useState(question?.text_en ?? "");
  const [textKm, setTextKm] = useState(question?.text_km ?? "");
  const [options, setOptions] = useState<OptionForm[]>(() =>
    question ? fromQuestion(question, tags) : [blankOption(tags), blankOption(tags)]
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const idBase = question ? `q${question.id}` : "new";

  /** A message about a field goes away as soon as that field is edited, not at the next save. */
  const clearError = (...paths: string[]) => {
    setFormError("");
    setFieldErrors((current) => {
      if (!paths.some((path) => path in current)) return current;
      const next = { ...current };
      for (const path of paths) delete next[path];
      return next;
    });
  };

  const patchOption = (index: number, patch: Partial<OptionForm>) => {
    clearError(...Object.keys(patch).map((field) => `options.${index}.${field}`));
    setOptions((current) => current.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  };

  /** Typing the English text of a new option suggests its id, until it is edited by hand. */
  const setOptionText = (index: number, value: string) => {
    clearError(`options.${index}.text_en`, `options.${index}.id`);
    setOptions((current) => {
      const taken = new Set(current.filter((_, i) => i !== index).map((o) => o.id));
      return current.map((o, i) =>
        i !== index ? o : { ...o, text_en: value, ...(o.isNew && !o.idTouched ? { id: value.trim() ? uniqueId(slug(value), taken) : "" } : {}) }
      );
    });
  };

  const moveOption = (index: number, direction: -1 | 1) => {
    setFieldErrors({}); // messages are keyed by position, which is about to change
    setOptions((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const removeOption = (index: number) => {
    setFieldErrors({});
    setOptions((current) => current.filter((_, i) => i !== index));
  };

  const setPreferenceKind = (index: number, kind: string) => {
    if (!kind) return patchOption(index, { preference: null });
    const first = kind === "budgetCapUsd" ? 1000 : meta.preferenceChoices[kind as keyof EditorMeta["preferenceChoices"]][0];
    patchOption(index, { preference: { [kind]: first } as Preference });
  };

  async function save() {
    setFormError("");
    setFieldErrors({});

    const input: QuestionInput = {
      section,
      text_en: textEn.trim(),
      text_km: textKm.trim() || null,
      options: options.map((o) => ({
        id: o.id.trim(),
        text_en: o.text_en.trim(),
        text_km: o.text_km.trim() || null,
        points: Object.fromEntries(tags.filter((t) => o.points[t] > 0).map((t) => [t, o.points[t]])),
        preference: o.preference,
        because_en: o.because_en.trim() || null,
        because_km: o.because_km.trim() || null,
      })),
    };

    setSaving(true);
    try {
      if (question) await updateQuestion(question.id, input);
      else await createQuestion(input);
      onSaved();
    } catch (err) {
      if (err instanceof AdminQuizError) {
        setFormError(err.message);
        setFieldErrors(err.fields);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  const summary = (o: OptionForm) => {
    const parts = tags.filter((t) => o.points[t] > 0).map((t) => `${TAG_LABELS[t].name} +${o.points[t]}`);
    return parts.length > 0 ? parts.join(", ") : "Scores nothing";
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="rounded-lg border border-sky/30 bg-white"
      aria-label={question ? "Edit question" : "New question"}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky/15 px-4 py-3">
        <h2 className="font-display text-sm font-extrabold text-blue-ink">
          {question ? `Edit question ${question.id}` : "New question"}
        </h2>
        {question?.is_default && <Tag>Built-in question</Tag>}
      </div>

      <div className="grid gap-4 p-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Field label="Section" htmlFor={`${idBase}-section`} error={fieldErrors.section}>
            <select
              id={`${idBase}-section`}
              className={selectClass}
              value={section}
              onChange={(e) => {
                clearError("section");
                setSection(e.target.value as QuizSection);
              }}
            >
              {meta.sections.map((s) => (
                <option key={s} value={s}>
                  {SECTION_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Question (English)" htmlFor={`${idBase}-text-en`} required error={fieldErrors.text_en}>
            <input
              id={`${idBase}-text-en`}
              className={inputClass}
              value={textEn}
              maxLength={300}
              onChange={(e) => {
                clearError("text_en");
                setTextEn(e.target.value);
              }}
              placeholder="What do you enjoy most in your free time?"
            />
          </Field>
        </div>

        <Field
          label="Question (Khmer)"
          htmlFor={`${idBase}-text-km`}
          error={fieldErrors.text_km}
          hint="Optional. Khmer readers see the English wording until you add this."
        >
          <input
            id={`${idBase}-text-km`}
            className={inputClass}
            value={textKm}
            maxLength={300}
            onChange={(e) => {
              clearError("text_km");
              setTextKm(e.target.value);
            }}
            lang="km"
          />
        </Field>

        <div>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3 className="text-[12.5px] font-semibold text-slate-800">
              Options <span className="font-normal text-gray-soft">({options.length} of {meta.limits.maxOptions} at most)</span>
            </h3>
          </div>
          {fieldErrors.options && (
            <p role="alert" className="mb-2 text-[11.5px] font-semibold text-rose-700">
              {fieldErrors.options}
            </p>
          )}

          <ol className="grid gap-3">
            {options.map((option, index) => {
              const at = (field: string) => `options.${index}.${field}`;
              const prefKind = option.preference ? Object.keys(option.preference)[0] ?? "" : "";
              const extraKinds = option.preference ? Object.keys(option.preference).slice(1) : [];
              const scores = tags.some((t) => option.points[t] > 0);
              const optionId = `${idBase}-opt-${option.key}`;

              return (
                <li key={option.key} className="rounded-lg border border-sky/20 bg-powder/40 p-3.5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-blue-ink">
                      Option {index + 1}
                      <span className="ml-2 font-medium text-gray-soft">{summary(option)}</span>
                    </p>
                    <div className="flex items-center gap-1">
                      <button type="button" className={btnGhost} onClick={() => moveOption(index, -1)} disabled={index === 0} aria-label={`Move option ${index + 1} up`}>
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button type="button" className={btnGhost} onClick={() => moveOption(index, 1)} disabled={index === options.length - 1} aria-label={`Move option ${index + 1} down`}>
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={btnGhost}
                        onClick={() => removeOption(index)}
                        disabled={options.length <= meta.limits.minOptions}
                        aria-label={`Remove option ${index + 1}`}
                        title={options.length <= meta.limits.minOptions ? `A question needs at least ${meta.limits.minOptions} options` : "Remove this option"}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Answer (English)" htmlFor={`${optionId}-en`} required error={fieldErrors[at("text_en")]}>
                      <input id={`${optionId}-en`} className={inputClass} value={option.text_en} maxLength={200} onChange={(e) => setOptionText(index, e.target.value)} />
                    </Field>
                    <Field label="Answer (Khmer)" htmlFor={`${optionId}-km`} error={fieldErrors[at("text_km")]}>
                      <input id={`${optionId}-km`} className={inputClass} value={option.text_km} maxLength={200} lang="km" onChange={(e) => patchOption(index, { text_km: e.target.value })} />
                    </Field>
                    <Field
                      label={
                        <span className="inline-flex items-center gap-1">
                          Id {!option.isNew && <Lock className="h-3 w-3 text-gray-soft" aria-label="Locked" />}
                        </span>
                      }
                      htmlFor={`${optionId}-id`}
                      required
                      error={fieldErrors[at("id")]}
                      hint={
                        option.isNew
                          ? "Made from the answer. Locked once saved: students' saved answers are stored under it."
                          : "Locked, because students' saved answers are stored under it."
                      }
                    >
                      <input
                        id={`${optionId}-id`}
                        className={`${inputClass} font-mono text-[12.5px] ${option.isNew ? "" : "bg-slate-50 text-slate-500"}`}
                        value={option.id}
                        readOnly={!option.isNew}
                        maxLength={40}
                        onChange={(e) => patchOption(index, { id: e.target.value, idTouched: true })}
                      />
                    </Field>
                  </div>

                  <fieldset className="mt-3">
                    <legend className="mb-1.5 text-[12.5px] font-semibold text-slate-800">
                      Scoring <span className="font-normal text-gray-soft">— how much this answer points toward each kind of interest (0 = not at all)</span>
                    </legend>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {tags.map((tag) => (
                        <label key={tag} className="grid gap-1 text-[11.5px] font-semibold text-slate-700" title={TAG_LABELS[tag].hint}>
                          {TAG_LABELS[tag].name}
                          <select
                            className={selectClass}
                            value={option.points[tag]}
                            onChange={(e) => patchOption(index, { points: { ...option.points, [tag]: Number(e.target.value) } })}
                          >
                            {Array.from({ length: meta.limits.maxPoints + 1 }, (_, n) => (
                              <option key={n} value={n}>
                                {n === 0 ? "0 – none" : n}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                    {fieldErrors[at("points")] && (
                      <p role="alert" className="mt-1.5 text-[11.5px] font-semibold text-rose-700">
                        {fieldErrors[at("points")]}
                      </p>
                    )}
                  </fieldset>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field
                      label="“Because you…” (English)"
                      htmlFor={`${optionId}-because-en`}
                      required={scores}
                      error={fieldErrors[at("because_en")]}
                      hint={scores ? "Shown to students as the reason, e.g. “enjoy computers and games”." : "Only needed when the answer scores points."}
                    >
                      <input id={`${optionId}-because-en`} className={inputClass} value={option.because_en} maxLength={200} placeholder="enjoy computers and games" onChange={(e) => patchOption(index, { because_en: e.target.value })} />
                    </Field>
                    <Field label="“Because you…” (Khmer)" htmlFor={`${optionId}-because-km`} error={fieldErrors[at("because_km")]}>
                      <input id={`${optionId}-because-km`} className={inputClass} value={option.because_km} maxLength={200} lang="km" onChange={(e) => patchOption(index, { because_km: e.target.value })} />
                    </Field>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <Field
                      label="Also sets a preference"
                      htmlFor={`${optionId}-pref`}
                      hint={prefKind ? PREFERENCE_LABELS[prefKind]?.hint : "Optional. Reorders the results instead of choosing which majors match."}
                      error={fieldErrors[at("preference")]}
                    >
                      <select id={`${optionId}-pref`} className={selectClass} value={prefKind} onChange={(e) => setPreferenceKind(index, e.target.value)}>
                        <option value="">None</option>
                        {PREFERENCE_KINDS.map((kind) => (
                          <option key={kind} value={kind}>
                            {PREFERENCE_LABELS[kind].name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    {prefKind && prefKind !== "budgetCapUsd" && (
                      <Field label="Value" htmlFor={`${optionId}-pref-value`}>
                        <select
                          id={`${optionId}-pref-value`}
                          className={selectClass}
                          value={String((option.preference as Record<string, unknown>)[prefKind])}
                          onChange={(e) => patchOption(index, { preference: { [prefKind]: e.target.value } as Preference })}
                        >
                          {meta.preferenceChoices[prefKind as keyof EditorMeta["preferenceChoices"]].map((choice) => (
                            <option key={choice} value={choice}>
                              {choice}
                            </option>
                          ))}
                        </select>
                      </Field>
                    )}

                    {prefKind === "budgetCapUsd" && (
                      <Field label="Tuition ceiling per year (USD)" htmlFor={`${optionId}-pref-value`}>
                        <div className="flex items-center gap-3">
                          <input
                            id={`${optionId}-pref-value`}
                            type="number"
                            min={1}
                            className={inputClass}
                            disabled={option.preference?.budgetCapUsd === "none"}
                            value={typeof option.preference?.budgetCapUsd === "number" ? option.preference.budgetCapUsd : ""}
                            onChange={(e) => patchOption(index, { preference: { budgetCapUsd: Number(e.target.value) } })}
                          />
                          <label className="flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={option.preference?.budgetCapUsd === "none"}
                              onChange={(e) => patchOption(index, { preference: { budgetCapUsd: e.target.checked ? "none" : 1000 } })}
                            />
                            No ceiling
                          </label>
                        </div>
                      </Field>
                    )}
                  </div>
                  {extraKinds.length > 0 && (
                    <p className="mt-2 text-[11.5px] text-gray-soft">
                      This option also sets: {extraKinds.join(", ")} (kept as is; choose a preference above to replace them all).
                    </p>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="mt-3">
            <button
              type="button"
              className={btnSecondary}
              disabled={options.length >= meta.limits.maxOptions}
              onClick={() => setOptions((current) => [...current, blankOption(tags)])}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add an option
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sky/15 bg-powder/40 px-4 py-3">
        <p role="alert" className="min-h-[1.25rem] text-[12.5px] font-semibold text-rose-700">
          {formError}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" className={btnSecondary} onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className={btnPrimary} disabled={saving}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {question ? "Save changes" : "Add question"}
          </button>
        </div>
      </div>
    </form>
  );
}
