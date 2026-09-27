"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/src/i18n";
import { Compass, X } from "lucide-react";
import { Button } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { hasSeenPrompt, markPromptSeen } from "@/app/lib/findPath";

/**
 * How recently an account must have been created to count as new. Generous on
 * purpose: someone registers, waits for the email, and verifies a few minutes
 * later, and Google sign-ups give no other signal that the account is new.
 */
const NEW_ACCOUNT_WINDOW_MS = 60 * 60 * 1000;
/** A beat after arriving, so it does not land on top of the page loading. */
const SHOW_DELAY_MS = 1200;
const RETRY_DELAY_MS = 1500;
const MAX_RETRIES = 8;

/** Places the prompt would be in the way, or pointless. */
const QUIET_SECTIONS = new Set(["find-your-path", "auth", "admin"]);

const FOCUSABLE = "a[href], button:not([disabled])";

/**
 * A one-time, skippable invitation to take the "find your path" quiz, shown
 * after a new account is created.
 *
 * "New" means the email link brought them back with `?verified=true`, or the
 * account is under an hour old. Either way it is shown at most once per account
 * per browser — recorded when it appears, not when it is dismissed, so ignoring
 * it does not mean seeing it again tomorrow — and never while another dialog is
 * open. The quiz is members-only, so a new account is exactly who this is for:
 * it is the first thing they can now do that a visitor could not.
 */
export default function NewAccountQuizPrompt() {
  const t = useTranslations("findPath.prompt");
  const { user, loading } = useAuth();
  const pathname = usePathname() ?? "/";

  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusTo = useRef<Element | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    if (QUIET_SECTIONS.has(pathname.split("/")[1] ?? "")) return;
    if (hasSeenPrompt(user.id)) return;

    const justVerified = new URLSearchParams(window.location.search).get("verified") === "true";
    const created = Date.parse(user.created_at);
    const isRecent = Number.isFinite(created) && Date.now() - created < NEW_ACCOUNT_WINDOW_MS;
    if (!justVerified && !isRecent) return;

    let retries = 0;
    let timer = window.setTimeout(function attempt() {
      // An ad or another dialog is up: wait a moment instead of stacking on top of it.
      if (document.querySelector('[role="dialog"]') && retries++ < MAX_RETRIES) {
        timer = window.setTimeout(attempt, RETRY_DELAY_MS);
        return;
      }
      markPromptSeen(user.id);
      returnFocusTo.current = document.activeElement;
      setOpen(true);

      if (justVerified) {
        // Drop the marker so a refresh, a bookmark or a shared link does not carry it.
        const url = new URL(window.location.href);
        url.searchParams.delete("verified");
        window.history.replaceState(window.history.state, "", url.toString());
      }
    }, SHOW_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [user, loading, pathname]);

  const close = () => {
    setOpen(false);
    const target = returnFocusTo.current;
    if (target instanceof HTMLElement) target.focus();
  };

  // Escape closes; Tab stays inside the dialog while it is open.
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE + ":not([data-close])")?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!items || items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={close}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="find-path-prompt-title"
        aria-describedby="find-path-prompt-body"
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-sky/15 bg-panel p-6 text-center shadow-xl animate-in zoom-in-95 duration-200 sm:p-8"
      >
        <button
          type="button"
          data-close
          onClick={close}
          aria-label={t("close")}
          className="absolute right-3 top-3 rounded-md p-1.5 text-gray-soft transition-colors hover:bg-sitomo hover:text-blue-ink"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sitomo text-sky-deep">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </span>

        <p className="text-xs font-extrabold uppercase tracking-wider text-sky-deep">{t("welcome")}</p>
        <h2 id="find-path-prompt-title" className="mt-1 font-display text-2xl font-extrabold tracking-tight text-blue-ink">
          {t("title")}
        </h2>
        <p id="find-path-prompt-body" className="mt-3 text-sm font-medium text-gray-body sm:text-base">
          {t("body")}
        </p>

        <div className="mt-6 flex flex-col gap-2">
          <Button href="/find-your-path" fullWidth onClick={close}>
            {t("cta")}
          </Button>
          <Button variant="ghost" fullWidth onClick={close}>
            {t("later")}
          </Button>
        </div>
      </div>
    </div>
  );
}
