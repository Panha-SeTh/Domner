"use client";

/**
 * The automated check, as it happens.
 *
 * Shows each pipeline stage arriving rather than a spinner, because a cold
 * check takes several seconds and the steps are half the point of the feature:
 * a student who watches "Page content read → Scam patterns screened → Assessed
 * by AI" learns what checking a link actually involves. A number on its own
 * teaches nothing and invites more trust than it deserves.
 *
 * The step `label`, `detail`, `findings` and `summary` are written by the API
 * in English and rendered as they arrive, exactly as the existing AutoCheckPanel
 * already renders `findings`. Only the chrome around them is translated.
 */

import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MinusCircle,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { ApiReportStep, ApiVerificationReport, RiskLevel } from "@/app/lib/api";

/**
 * Colours by risk band, matching the verify page's existing scale.
 *
 * Keyed on `level`, never on `trustScore` — the two count in opposite
 * directions and a band is the safer thing to branch on.
 */
const BAND: Record<RiskLevel, { panel: string; bar: string }> = {
  high: { panel: "bg-rose-50 text-rose-700 border-rose-200", bar: "bg-rose-500" },
  caution: { panel: "bg-momo text-blue-ink border-momo", bar: "bg-amber-500" },
  low: { panel: "bg-emerald-50 text-emerald-700 border-emerald-200", bar: "bg-emerald-500" },
};

const STEP_ICON = {
  ok: CheckCircle2,
  warning: AlertTriangle,
  failed: XCircle,
  skipped: MinusCircle,
} as const;

const STEP_TONE = {
  ok: "text-emerald-600",
  warning: "text-amber-600",
  failed: "text-rose-600",
  skipped: "text-gray-soft",
} as const;

function StepRow({ step }: { step: ApiReportStep }) {
  const Icon = STEP_ICON[step.status];

  return (
    <li className="flex items-start gap-2.5">
      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${STEP_TONE[step.status]}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-bold leading-snug">{step.label}</p>
        <p className="text-[11px] sm:text-xs text-gray-body font-medium leading-snug break-words">
          {step.detail}
        </p>
      </div>
    </li>
  );
}

export interface LiveCheckPanelProps {
  /** Steps received so far. Drives the progress list while a check is running. */
  steps: ApiReportStep[];
  /** The finished report, once it arrives. */
  report: ApiVerificationReport | null;
  running: boolean;
  error?: string;
}

export default function LiveCheckPanel({ steps, report, running, error }: LiveCheckPanelProps) {
  const t = useTranslations("verify");

  // While running there is no band yet, so the shell stays neutral rather than
  // flashing a colour the finished report might contradict.
  const band = report ? BAND[report.level] : null;

  return (
    <div
      className={`rounded-2xl border p-5 sm:p-6 shadow-xs ${band ? band.panel : "bg-white border-sky/15"}`}
      aria-live="polite"
      aria-busy={running}
    >
      <div className="flex items-center gap-2 mb-4">
        {running ? (
          <Loader2 className="w-5 h-5 shrink-0 animate-spin text-sky-deep" aria-hidden="true" />
        ) : report?.level === "low" ? (
          <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
        ) : (
          <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
        )}
        <span className="font-display font-extrabold text-sm sm:text-base">
          {running ? t("liveCheckRunning") : t("liveCheckDone")}
        </span>
        {report?.cached && (
          <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
            {t("liveCheckCached")}
          </span>
        )}
      </div>

      {report && (
        <div className="mb-4">
          <div className="flex items-baseline gap-2 mb-1.5">
            <span className="font-display text-3xl font-extrabold leading-none">
              {report.trustScore}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider opacity-75">
              {t("trustScoreLabel")}
            </span>
          </div>
          {/* A bar, not a ring: it reads as "how full is this" at a glance, and
              fills left-to-right in the direction the number improves. */}
          <div
            className="h-2 w-full rounded-full bg-black/10 overflow-hidden"
            role="meter"
            aria-valuenow={report.trustScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("trustScoreLabel")}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${band?.bar ?? ""}`}
              style={{ width: `${report.trustScore}%` }}
            />
          </div>
          <p className="text-xs sm:text-sm font-semibold mt-3 leading-snug">{report.summary}</p>
        </div>
      )}

      <ol className="space-y-2.5 mb-4">
        {steps.map((step) => (
          <StepRow key={step.key} step={step} />
        ))}
      </ol>

      {error && (
        <p className="text-xs sm:text-sm font-semibold text-rose-700 mb-3" role="alert">
          {error}
        </p>
      )}

      {report && report.findings.length > 0 && (
        <ul className="space-y-2 mb-3">
          {report.findings.map((finding, i) => (
            <li key={i} className="flex items-start gap-2 text-xs sm:text-sm font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{finding}</span>
            </li>
          ))}
        </ul>
      )}

      {report && report.passed.length > 0 && (
        <ul className="space-y-1.5">
          {report.passed.map((item, i) => (
            <li
              key={i}
              className="flex items-start gap-2 text-xs sm:text-sm font-medium opacity-80"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}

      {report && (
        <p className="text-[11px] mt-4 opacity-75 font-medium">
          {report.engine === "rules" ? t("liveCheckRulesOnly") : t("liveCheckDisclaimer")}
        </p>
      )}
    </div>
  );
}
