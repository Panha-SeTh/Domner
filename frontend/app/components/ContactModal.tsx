"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useLenis } from "@/app/context/LenisContext";
import { PROMOTE_CONTACT } from "@/app/data/workshops";
import {
  Megaphone,
  Mail,
  Phone,
  Send,
  X,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { submitInquiry } from "@/app/lib/api";
import { usePathname } from "@/src/i18n";
import { useAuth } from "@/app/context/AuthContext";

export interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: "general" | "promote";
}

export default function ContactModal({
  isOpen,
  onClose,
  initialMode = "promote",
}: ContactModalProps) {
  const t = useTranslations("opportunities");
  const tFooter = useTranslations("footer");
  const lenis = useLenis();
  const pathname = usePathname();
  const { user } = useAuth();

  const [mode, setMode] = useState<"general" | "promote">(initialMode);
  const [inquiryOrg, setInquiryOrg] = useState("");
  const [inquiryContact, setInquiryContact] = useState("");
  const [inquiryMsg, setInquiryMsg] = useState("");
  const [inquirySubmitted, setInquirySubmitted] = useState(false);

  // Sync state on modal open without cascading effect renders
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setMode(initialMode);
      setInquirySubmitted(false);
      setInquiryContact("");
      setInquiryOrg("");
      setInquiryMsg("");
    }
  }

  useEffect(() => {
    if (isOpen) {
      lenis?.stop();
    } else {
      lenis?.start();
    }
    return () => {
      lenis?.start();
    };
  }, [isOpen, lenis]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      window.location.href = `/auth/signin?next=${encodeURIComponent(pathname || "/")}`;
      return;
    }
    
    if (!inquiryOrg.trim() || !inquiryContact.trim() || !inquiryMsg.trim()) return;

    try {
      await submitInquiry({
        organization: inquiryOrg.trim(),
        contact: inquiryContact.trim(),
        message: inquiryMsg.trim(),
        sourcePage: mode === "promote" ? "ContactModal-Promote" : "ContactModal-General",
      });
      setInquirySubmitted(true);
    } catch (err: unknown) {
      console.error("Failed to submit inquiry:", err);
      // Fallback to mailto if API fails to avoid blocking the user
      const subjectPrefix = mode === "promote" ? "Promote with Domner" : "Contact Domner Inquiry";
      const subject = `${subjectPrefix} — ${inquiryOrg}`;
      const body = `${inquiryMsg}\n\n— Contact Info: ${inquiryContact}\n— From: ${inquiryOrg}`;
      window.location.href = `mailto:${PROMOTE_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setInquirySubmitted(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-[#11171E] rounded-2xl max-w-lg sm:max-w-xl w-full p-6 sm:p-7 relative border border-sky/20 dark:border-white/10 max-h-[90vh] overflow-y-auto no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden shadow-2xl animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-sitomo/60 dark:bg-white/10 flex items-center justify-center text-blue-ink dark:text-white hover:bg-sitomo dark:hover:bg-white/20 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Mode Selector Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-powder dark:bg-white/5 rounded-lg mb-5 w-fit border border-sky/15 dark:border-white/10">
          <button
            type="button"
            onClick={() => {
              setMode("promote");
              setInquirySubmitted(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              mode === "promote"
                ? "bg-white dark:bg-[#161F28] text-sky-deep dark:text-sky-bright shadow-xs"
                : "text-gray-soft dark:text-gray-400 hover:text-blue-ink dark:hover:text-white"
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>{tFooter("promoteWithDomner")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("general");
              setInquirySubmitted(false);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
              mode === "general"
                ? "bg-white dark:bg-[#161F28] text-sky-deep dark:text-sky-bright shadow-xs"
                : "text-gray-soft dark:text-gray-400 hover:text-blue-ink dark:hover:text-white"
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{tFooter("contactUs")}</span>
          </button>
        </div>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-lg bg-momo/80 dark:bg-amber-950/40 border border-momo dark:border-amber-800/30 flex items-center justify-center shrink-0">
            {mode === "promote" ? (
              <Megaphone className="w-5 h-5 text-sky-deep dark:text-sky-bright" />
            ) : (
              <Mail className="w-5 h-5 text-sky-deep dark:text-sky-bright" />
            )}
          </div>
          <div>
            <h3
              id="contact-modal-title"
              className="font-display text-lg sm:text-xl font-extrabold text-blue-ink dark:text-white"
            >
              {mode === "promote" ? t("promoteOnDomner") : tFooter("contactUs")}
            </h3>
            <p className="text-xs text-sky-deep dark:text-sky-bright font-semibold flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>Domner Partnerships & Support</span>
            </p>
          </div>
        </div>

        <p className="text-xs text-gray-body dark:text-gray-300 leading-relaxed mb-5 font-medium">
          {mode === "promote"
            ? t("promoteOnDomnerDesc")
            : t("promoteDesc")}
        </p>

        {/* Direct Contact Cards with Full Visibility (No Truncation) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
          <a
            href={`tel:${PROMOTE_CONTACT.phone.replace(/\s+/g, "")}`}
            className="flex sm:flex-col items-center sm:items-start gap-2.5 p-3 rounded-lg bg-powder/70 dark:bg-white/5 border border-sky/20 dark:border-white/10 hover:border-sky text-blue-ink dark:text-white transition-colors group"
          >
            <div className="w-8 h-8 rounded-md bg-white dark:bg-white/10 flex items-center justify-center text-sky-deep dark:text-sky-bright shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-gray-soft dark:text-gray-400 font-semibold">Call Us</p>
              <p className="text-xs sm:text-[13px] font-bold text-blue-ink dark:text-white whitespace-nowrap">
                {PROMOTE_CONTACT.phone}
              </p>
            </div>
          </a>

          <a
            href={`mailto:${PROMOTE_CONTACT.email}`}
            className="flex sm:flex-col items-center sm:items-start gap-2.5 p-3 rounded-lg bg-powder/70 dark:bg-white/5 border border-sky/20 dark:border-white/10 hover:border-sky text-blue-ink dark:text-white transition-colors group"
          >
            <div className="w-8 h-8 rounded-md bg-white dark:bg-white/10 flex items-center justify-center text-sky-deep dark:text-sky-bright shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-gray-soft dark:text-gray-400 font-semibold">Email</p>
              <p className="text-xs sm:text-[13px] font-bold text-blue-ink dark:text-white break-all sm:break-normal">
                {PROMOTE_CONTACT.email}
              </p>
            </div>
          </a>

          <a
            href={PROMOTE_CONTACT.telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex sm:flex-col items-center sm:items-start gap-2.5 p-3 rounded-lg bg-powder/70 dark:bg-white/5 border border-sky/20 dark:border-white/10 hover:border-sky text-blue-ink dark:text-white transition-colors group"
          >
            <div className="w-8 h-8 rounded-md bg-white dark:bg-white/10 flex items-center justify-center text-sky-deep dark:text-sky-bright shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <Send className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-gray-soft dark:text-gray-400 font-semibold">Telegram</p>
              <p className="text-xs sm:text-[13px] font-bold text-blue-ink dark:text-white whitespace-nowrap">
                {PROMOTE_CONTACT.telegram}
              </p>
            </div>
          </a>
        </div>

        {/* Message Form or Success Banner */}
        {inquirySubmitted ? (
          <div className="p-4 rounded-lg bg-sitomo dark:bg-cyan-950/30 border border-sky/20 dark:border-cyan-800/30 text-center text-blue-ink dark:text-white text-xs font-medium">
            <p className="font-bold text-sm mb-1 text-sky-deep dark:text-sky-bright">
              {t("inquirySuccessTitle", { fallback: "Thank You" })}
            </p>
            <p className="text-gray-body dark:text-gray-300">
              {t("inquirySuccessDesc", { fallback: "We have received your inquiry directly on Telegram and will get back to you within 24 hours." })}
            </p>
            <button
              type="button"
              onClick={() => setInquirySubmitted(false)}
              className="mt-3 text-xs font-bold text-sky-deep dark:text-sky-bright underline hover:opacity-80 cursor-pointer"
            >
              Send another message
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendInquiry} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-blue-ink dark:text-white mb-1">
                {mode === "promote" ? t("institutionOrCompany") : "Name / Organization"}
              </label>
              <input
                type="text"
                required
                placeholder={
                  mode === "promote"
                    ? t("institutionOrCompany")
                    : "Your name or organization"
                }
                value={inquiryOrg}
                onChange={(e) => setInquiryOrg(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-sky/25 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-blue-ink dark:text-white placeholder:text-gray-soft/70 focus:outline-none focus:ring-2 focus:ring-sky"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-blue-ink dark:text-white mb-1">
                {t("contactInfoPlaceholder")}
              </label>
              <input
                type="text"
                required
                placeholder="e.g. (855) 972978717, yourname@email.com, or @telegram"
                value={inquiryContact}
                onChange={(e) => setInquiryContact(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-sky/25 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-blue-ink dark:text-white placeholder:text-gray-soft/70 focus:outline-none focus:ring-2 focus:ring-sky"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-blue-ink dark:text-white mb-1">
                Message Details
              </label>
              <textarea
                required
                rows={3}
                placeholder={
                  mode === "promote"
                    ? t("tellUsAboutEvent")
                    : "Tell us how we can help you..."
                }
                value={inquiryMsg}
                onChange={(e) => setInquiryMsg(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-sky/25 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-blue-ink dark:text-white placeholder:text-gray-soft/70 focus:outline-none focus:ring-2 focus:ring-sky"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-md bg-[#7AB3B7] hover:bg-[#68A1A5] text-white font-bold text-xs sm:text-sm transition-all duration-150 shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{t("sendInquiry")}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
