"use client";

import { useState } from "react";
import { Link, usePathname } from "@/src/i18n";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Phone, Mail, Send, Megaphone, ArrowRight } from "lucide-react";
import { PROMOTE_CONTACT } from "@/app/data/workshops";
import { useLenis } from "@/app/context/LenisContext";
import ContactModal from "./ContactModal";

interface FooterProps {
  className?: string;
}

type FooterLinkItem = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export default function Footer({ className = "" }: FooterProps) {
  const t = useTranslations("footer");
  const tNav = useTranslations("nav");
  const tOpp = useTranslations("opportunities");

  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"general" | "promote">("promote");
  const pathname = usePathname();
  const lenis = useLenis();

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (pathname === "/") {
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(0, { duration: 1.2 });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const openContact = (mode: "general" | "promote") => {
    setModalMode(mode);
    setContactModalOpen(true);
  };

  const exploreSection: { heading: string; links: FooterLinkItem[] } = {
    heading: t("explore"),
    links: [
      { label: t("careers"), href: "/careers" },
      { label: t("majors"), href: "/majors" },
      { label: t("universities"), href: "/universities" },
      { label: t("scholarships"), href: "/scholarships" },
      { label: t("opportunity"), href: "/opportunities" },
      { label: tNav("verify"), href: "/verify" },
    ],
  };

  const toolsSection: { heading: string; links: FooterLinkItem[] } = {
    heading: t("tools"),
    links: [
      { label: t("pricing"), href: "/pricing" },
      { label: t("informationCheck"), href: "/verify" },
      { label: t("savedOpportunities"), href: "/saved" },
      { label: t("adminPortal"), href: "/admin" },
    ],
  };

  const aboutSection: { heading: string; links: FooterLinkItem[] } = {
    heading: t("about"),
    links: [
      { label: t("aboutDomner"), href: "/about" },
      { label: t("contactUs"), onClick: () => openContact("general") },
      { label: t("privacyPolicy"), href: "#" },
      { label: t("termsOfUse"), href: "#" },
    ],
  };

  const renderLink = (l: FooterLinkItem) => {
    if (l.onClick) {
      return (
        <button
          type="button"
          onClick={l.onClick}
          className="inline-block py-1 hover:text-[#3F7377] dark:hover:text-white transition-colors duration-150 cursor-pointer text-left"
        >
          {l.label}
        </button>
      );
    }
    if (l.href && (l.href.startsWith("#") || l.href.startsWith("http"))) {
      return (
        <a
          href={l.href}
          className="inline-block py-1 hover:text-[#3F7377] dark:hover:text-white transition-colors duration-150"
        >
          {l.label}
        </a>
      );
    }
    return (
      <Link
        href={l.href ?? "/"}
        className="inline-block py-1 hover:text-[#3F7377] dark:hover:text-white transition-colors duration-150"
      >
        {l.label}
      </Link>
    );
  };

  return (
    <>
      <footer
        className={`relative overflow-hidden bg-gradient-to-b from-[#EBF5F5] via-[#E2F0F1] to-[#D8ECEE] dark:from-[#0B1215] dark:via-[#0E161A] dark:to-[#080E11] border-t border-[#B9DCDE] dark:border-white/10 mt-auto transition-colors ${className}`}
      >
        {/* Top luminous accent highlight */}
        <div
          className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#7AB3B7]/70 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        {/* Ambient soft lighting glows */}
        <div
          className="absolute -top-20 right-1/4 w-80 h-80 rounded-full bg-white/50 dark:bg-white/5 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-20 left-1/4 w-80 h-80 rounded-full bg-[#7AB3B7]/20 dark:bg-[#7AB3B7]/10 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Subtle geometric dot pattern */}
        <div
          className="absolute inset-0 bg-[radial-gradient(#6B9EA2_1px,transparent_1px)] [background-size:20px_20px] opacity-[0.14] dark:opacity-[0.05] pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full px-[25px] sm:px-10 lg:px-[80px] pt-12 pb-12 sm:pb-10">
          {/* ── Promote with Domner & Contact Banner ──────────────── */}
          <div className="mb-10 p-6 sm:p-7 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-[#7AB3B7]/30 dark:border-white/10 shadow-xs backdrop-blur-md relative overflow-hidden">
            {/* Ambient inner soft glow */}
            <div
              className="absolute -top-16 -right-16 w-52 h-52 bg-[#7AB3B7]/15 dark:bg-[#7AB3B7]/10 rounded-full blur-2xl pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              {/* Left: Brand Icon, Title & Purpose */}
              <div className="flex items-start sm:items-center gap-4 max-w-2xl">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#E1F2F2] to-[#D5ECEC] dark:from-white/10 dark:to-white/5 border border-[#7AB3B7]/30 dark:border-white/10 flex items-center justify-center shrink-0 text-sky-deep dark:text-sky-bright shadow-2xs">
                  <Megaphone className="w-6 h-6" strokeWidth={2.2} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-blue-ink dark:text-white tracking-tight">
                      {t("promoteWithDomner")}
                    </h2>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#7AB3B7]/20 text-sky-deep dark:text-sky-bright border border-[#7AB3B7]/30 dark:border-white/10">
                      Partnerships
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-gray-body dark:text-gray-300 font-medium mt-1 leading-relaxed">
                    {tOpp("promoteDesc")}
                  </p>
                </div>
              </div>

              {/* Right: Direct Contact Pills & CTA Button */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${PROMOTE_CONTACT.phone.replace(/\s+/g, "")}`}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-white/5 border border-[#7AB3B7]/30 dark:border-white/10 text-xs font-bold text-blue-ink dark:text-white hover:text-sky-deep dark:hover:text-sky-bright hover:border-sky transition-colors shadow-2xs"
                    title="Phone"
                  >
                    <Phone className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright shrink-0" />
                    <span>{PROMOTE_CONTACT.phone}</span>
                  </a>

                  <a
                    href={`mailto:${PROMOTE_CONTACT.email}`}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-white/5 border border-[#7AB3B7]/30 dark:border-white/10 text-xs font-bold text-blue-ink dark:text-white hover:text-sky-deep dark:hover:text-sky-bright hover:border-sky transition-colors shadow-2xs"
                    title="Email"
                  >
                    <Mail className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright shrink-0" />
                    <span>{PROMOTE_CONTACT.email}</span>
                  </a>

                  <a
                    href={PROMOTE_CONTACT.telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 dark:bg-white/5 border border-[#7AB3B7]/30 dark:border-white/10 text-xs font-bold text-blue-ink dark:text-white hover:text-sky-deep dark:hover:text-sky-bright hover:border-sky transition-colors shadow-2xs"
                    title="Telegram"
                  >
                    <Send className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright shrink-0" />
                    <span>{PROMOTE_CONTACT.telegram}</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => openContact("promote")}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7AB3B7] hover:bg-[#68A1A5] text-white text-xs sm:text-sm font-bold transition-all shadow-xs hover:shadow-sm cursor-pointer whitespace-nowrap group"
                >
                  <span>{t("contactUs")}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </div>
          </div>

          {/* ── Footer Navigation Grid ───────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 mb-8 sm:mb-10">
            {/* Brand Info */}
            <div className="lg:col-span-4 flex flex-col items-start">
              <Link
                href="/"
                onClick={handleLogoClick}
                className="inline-flex items-center gap-2.5 mb-3 group transition-transform active:scale-95 cursor-pointer"
              >
                <div className="relative w-8 h-8 shrink-0 flex items-center justify-center p-0.5 rounded-lg bg-white/80 dark:bg-white/10 border border-[#7AB3B7]/20 dark:border-white/10 shadow-2xs group-hover:scale-105 transition-transform duration-200">
                  <Image
                    src="/images/logo.png"
                    alt="Domner Logo"
                    width={28}
                    height={28}
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="font-display text-lg font-extrabold text-blue-ink dark:text-white tracking-tight">
                  Domner
                </span>
              </Link>
              <p className="text-sm text-gray-body dark:text-gray-300 leading-relaxed font-medium max-w-sm mb-4">
                {t("brandDescription")}
              </p>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-white/70 dark:bg-white/5 text-sky-deep dark:text-sky-bright border border-[#7AB3B7]/30 dark:border-white/10 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3F7377] dark:bg-[#7AB3B7]" />
                <span>{t("project")}</span>
              </div>
            </div>

            {/* Navigation Columns */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-6 sm:gap-8">
              {/* Column 1: Explore */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-ink dark:text-white mb-3.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3F7377] dark:bg-[#7AB3B7] shrink-0" />
                  <span>{exploreSection.heading}</span>
                </p>
                <ul className="space-y-1.5 text-sm text-gray-body dark:text-gray-300 font-medium">
                  {exploreSection.links.map((l, idx) => (
                    <li key={`${l.label}-${idx}`}>{renderLink(l)}</li>
                  ))}
                </ul>
              </div>

              {/* Column 2: Tools */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-ink dark:text-white mb-3.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3F7377] dark:bg-[#7AB3B7] shrink-0" />
                  <span>{toolsSection.heading}</span>
                </p>
                <ul className="space-y-1.5 text-sm text-gray-body dark:text-gray-300 font-medium">
                  {toolsSection.links.map((l, idx) => (
                    <li key={`${l.label}-${idx}`}>{renderLink(l)}</li>
                  ))}
                </ul>
              </div>

              {/* Column 3: About */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-blue-ink dark:text-white mb-3.5 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3F7377] dark:bg-[#7AB3B7] shrink-0" />
                  <span>{aboutSection.heading}</span>
                </p>
                <ul className="space-y-1.5 text-sm text-gray-body dark:text-gray-300 font-medium">
                  {aboutSection.links.map((l, idx) => (
                    <li key={`${l.label}-${idx}`}>{renderLink(l)}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-6 border-t border-[#B9DCDE]/80 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-gray-soft dark:text-gray-400 font-medium pr-16 sm:pr-0">
            <p className="leading-relaxed">
              {t("copyright", { year: new Date().getFullYear() })}
            </p>
            <p className="text-gray-faint dark:text-gray-500 shrink-0">
              {t("project")}
            </p>
          </div>
        </div>
      </footer>

      {/* Global Contact & Promote Modal */}
      <ContactModal
        isOpen={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        initialMode={modalMode}
      />
    </>
  );
}
