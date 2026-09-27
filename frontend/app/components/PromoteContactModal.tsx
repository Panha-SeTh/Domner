"use client";

import React, { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import {
  X,
  Megaphone,
  Send,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { Link, usePathname } from "@/src/i18n";
import { useAuth } from "@/app/context/AuthContext";
import { submitInquiry } from "../lib/api";

interface PromoteContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  sourcePage?: string;
}

export default function PromoteContactModal({
  isOpen,
  onClose,
  sourcePage = "workshops",
}: PromoteContactModalProps) {
  const t = useTranslations("workshops");
  const pathname = usePathname();
  const { user } = useAuth();

  const [organization, setOrganization] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Pre-fill contact with user email if available
  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setErrorMessage(null);
      if (user?.email && !contact) {
        setContact(user.email);
      }
    }
  }, [isOpen, user]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isSubmitting) {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting]);

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
    setTimeout(() => {
      setOrganization("");
      setContact(user?.email || "");
      setMessage("");
      setIsSuccess(false);
      setErrorMessage(null);
    }, 250);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organization.trim() || !contact.trim() || !message.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await submitInquiry({
        organization: organization.trim(),
        contact: contact.trim(),
        message: message.trim(),
        sourcePage,
      });
      setIsSuccess(true);
    } catch (err: unknown) {
      console.error("Failed to submit inquiry:", err);
      const msg = err instanceof Error ? err.message : t("inquiryError");
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-panel-raised rounded-2xl max-w-lg w-full p-6 sm:p-7 relative border border-sky/20 dark:border-white/10 shadow-xl max-h-[90vh] overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overscroll-contain"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          disabled={isSubmitting}
          aria-label={t("close")}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-sitomo/50 dark:bg-white/10 flex items-center justify-center text-blue-ink dark:text-white hover:bg-sitomo dark:hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="mb-4 pr-6">
          <div className="inline-flex items-center gap-1.5 bg-[#7AB3B7]/15 text-[#5B9DA2] dark:text-[#7AB3B7] text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-[#7AB3B7]/30 mb-2">
            <Megaphone className="w-3 h-3" />
            <span>{t("promoteWithDomner")}</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-bold text-blue-ink dark:text-white leading-tight">
            {t("promoteOnDomner")}
          </h3>
          <p className="text-xs sm:text-sm text-gray-body dark:text-gray-300 mt-1 font-medium leading-relaxed">
            {t("promoteDesc")}
          </p>
        </div>

        {!user ? (
          /* ── REQUIRE SIGN IN SCREEN ──────────────────────────────── */
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-full bg-sitomo/80 dark:bg-white/10 border border-sky/30 text-sky-deep dark:text-sky-bright flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7 stroke-[1.75]" />
            </div>

            <div className="space-y-1.5 max-w-sm mx-auto">
              <h4 className="font-display text-lg sm:text-xl font-bold text-blue-ink dark:text-white">
                {t("signInToInquire")}
              </h4>
              <p className="text-xs sm:text-sm text-gray-body dark:text-gray-300 leading-relaxed font-medium">
                {t("signInToInquireDesc")}
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2.5 max-w-xs mx-auto">
              <Link
                href={`/auth/signin?next=${encodeURIComponent(pathname || "/workshops")}`}
                onClick={handleClose}
                className="w-full py-3 rounded-md bg-[#7AB3B7] text-white font-bold text-sm hover:bg-[#68A1A5] transition-colors duration-150 ease-out text-center block cursor-pointer"
              >
                {t("signInOrRegister")}
              </Link>
              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2 rounded-md text-gray-soft hover:text-blue-ink dark:text-gray-400 dark:hover:text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {t("close")}
              </button>
            </div>
          </div>
        ) : isSuccess ? (
          /* ── SUCCESS CONFIRMATION SCREEN ────────────────────────── */
          <div className="text-center py-4 space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border-2 border-emerald-400 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 stroke-[2]" />
            </div>

            <div className="space-y-1.5 max-w-sm mx-auto">
              <h4 className="font-display text-xl sm:text-2xl font-bold text-blue-ink dark:text-white">
                {t("inquirySuccessTitle")}
              </h4>
              <p className="text-xs sm:text-sm text-gray-body dark:text-gray-300 leading-relaxed font-medium">
                {t("inquirySuccessDesc")}
              </p>
            </div>

            <div className="pt-2 max-w-xs mx-auto">
              <button
                type="button"
                onClick={handleClose}
                className="w-full py-3 rounded-md bg-[#7AB3B7] text-white font-bold text-sm hover:bg-[#68A1A5] transition-colors duration-150 ease-out cursor-pointer"
              >
                {t("close")}
              </button>
            </div>
          </div>
        ) : (
          /* ── INQUIRY FORM (AUTHENTICATED) ────────────────────────── */
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Clean, integrated account indicator */}
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-powder/60 dark:bg-white/5 border border-sky/20 dark:border-white/10 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-full bg-[#7AB3B7] text-white flex items-center justify-center shrink-0 font-bold text-[11px]">
                  {user.name ? user.name.charAt(0).toUpperCase() : "U"}
                </div>
                <span className="font-bold text-blue-ink dark:text-white truncate">
                  {user.name}
                </span>
                <span className="text-gray-soft truncate hidden sm:inline">
                  ({user.email})
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-800/60">
                <ShieldCheck className="w-3 h-3" />
                <span>{t("verifiedAccount")}</span>
              </span>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2 text-rose-700 dark:text-rose-300 text-xs font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-tight">{errorMessage}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="inquiry-org"
                className="block text-xs sm:text-sm font-bold text-blue-ink dark:text-white mb-1.5"
              >
                {t("institutionOrCompany")}{" "}
                <span className="text-rose-500 font-bold">*</span>
              </label>
              <input
                id="inquiry-org"
                type="text"
                required
                maxLength={200}
                placeholder={t("institutionOrCompany")}
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-md border border-sky/20 bg-powder dark:bg-white/5 py-2.5 px-3.5 text-sm text-blue-ink dark:text-white placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out disabled:opacity-50"
              />
            </div>

            <div>
              <label
                htmlFor="inquiry-contact"
                className="block text-xs sm:text-sm font-bold text-blue-ink dark:text-white mb-1.5"
              >
                {t("contactInfoPlaceholder")}{" "}
                <span className="text-rose-500 font-bold">*</span>
              </label>
              <input
                id="inquiry-contact"
                type="text"
                required
                maxLength={200}
                placeholder={t("contactInfoPlaceholder")}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-md border border-sky/20 bg-powder dark:bg-white/5 py-2.5 px-3.5 text-sm text-blue-ink dark:text-white placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out disabled:opacity-50"
              />
            </div>

            <div>
              <label
                htmlFor="inquiry-message"
                className="block text-xs sm:text-sm font-bold text-blue-ink dark:text-white mb-1.5"
              >
                {t("tellUsAboutEvent")}{" "}
                <span className="text-rose-500 font-bold">*</span>
              </label>
              <textarea
                id="inquiry-message"
                required
                rows={3}
                maxLength={3000}
                placeholder={t("tellUsAboutEvent")}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-md border border-sky/20 bg-powder dark:bg-white/5 py-2.5 px-3.5 text-sm text-blue-ink dark:text-white placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out resize-none disabled:opacity-50"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-md bg-[#7AB3B7] text-white font-bold text-sm hover:bg-[#68A1A5] transition-colors duration-150 ease-out flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t("sending")}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{t("sendInquiry")}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
