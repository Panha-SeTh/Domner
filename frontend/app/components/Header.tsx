"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { Link, usePathname, useRouter } from "@/src/i18n";
import { useAuth } from "@/app/context/AuthContext";
import { fetchMyVerificationRequests } from "@/app/lib/api";
import { useLenis } from "@/app/context/LenisContext";
import SignOutButton from "./SignOutButton";
import Avatar from "./Avatar";
import {
  Menu,
  X,
  BookOpen,
  Compass,
  GraduationCap,
  Coins,
  Bookmark,
  ShieldCheck,
  Users,
  type LucideIcon,
  LayoutDashboard,
  ChevronDown,
  Globe,
  Sun,
  Moon,
  UserCircle,
  Sparkles,
  Route,
  Lock,
} from "lucide-react";
import { useTheme } from "@/app/context/ThemeContext";
import { UKFlag, CambodiaFlag } from "./FlagIcons";

type NavKey =
  | "findPath"
  | "careers"
  | "majors"
  | "universities"
  | "scholarships"
  | "opportunities"
  | "workshops"
  | "verify"
  | "pricing"
  | "saved"
  | "profile";

export interface HeaderProps {
  variant?: "default" | "home";
  activeNav?: NavKey;
  className?: string;
}

function useUnreadAnswers(signedIn: boolean): number {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    fetchMyVerificationRequests()
      .then((inbox) => {
        if (!cancelled) setUnread(inbox.unread);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  return signedIn ? unread : 0;
}

function UnreadBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      className="inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 rounded-full bg-sky-deep text-white text-[10px] font-extrabold leading-none"
      aria-label={`${count} new answer${count === 1 ? "" : "s"}`}
    >
      {count}
    </span>
  );
}

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return ref;
}

const subscribeToMount = () => () => {};

export default function Header({ variant = "default", activeNav, className = "" }: HeaderProps) {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { user, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeToMount, () => true, () => false);
  const isAdmin = user?.role === "admin";
  const unread = useUnreadAnswers(Boolean(user));
  const accountRef = useDismiss(accountOpen, () => setAccountOpen(false));
  const lenis = useLenis();

  const closeMenus = () => {
    setAccountOpen(false);
    setMenuOpen(false);
  };

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    closeMenus();
    if (pathname === "/") {
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(0, { duration: 1.2 });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const switchLocale = (newLocale: string) => {
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=31536000; SameSite=Lax`;
    router.replace(pathname, { locale: newLocale });
  };

  const NAV_LINKS: Array<{ key: NavKey; href: string; label: string; icon: LucideIcon; members?: boolean }> = [
    { key: "findPath", href: "/find-your-path", label: t("findPath"), icon: Route, members: true },
    { key: "careers", href: "/careers", label: t("careers"), icon: Compass },
    { key: "majors", href: "/majors", label: t("majors"), icon: BookOpen },
    { key: "universities", href: "/universities", label: t("universities"), icon: GraduationCap },
    { key: "scholarships", href: "/scholarships", label: t("scholarships"), icon: Coins },
    { key: "opportunities", href: "/opportunities", label: t("opportunities"), icon: Users },
    { key: "pricing", href: "/pricing", label: t("pricing"), icon: Sparkles },
  ];

  /**
   * A small padlock on members-only tabs while signed out. Nothing while we are still finding out.
   * On the desktop bar it floats in the gap after the label, so it takes no width and the
   * tabs do not have to squeeze to make room for it.
   */
  const lockMark = (link: { members?: boolean }, floating = false) =>
    link.members && !user && !loading ? (
      <>
        <Lock
          className={floating ? "absolute -right-3.5 top-1/2 w-3 h-3 -translate-y-1/2 opacity-70" : "w-3.5 h-3.5 opacity-70"}
          aria-hidden="true"
        />
        <span className="sr-only">{t("membersOnly")}</span>
      </>
    ) : null;

  // Lock body scroll and pause Lenis smooth scroll when mobile menu is open
  useEffect(() => {
    if (menuOpen) {
      lenis?.stop();
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
    } else {
      lenis?.start();
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    }
    return () => {
      lenis?.start();
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [menuOpen, lenis]);

  // Close menu on Escape key press
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const desktopLink = (active: boolean) =>
    `relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[13px] xl:text-sm font-semibold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-deep ${
      active
        ? "text-sky-deep dark:text-sky-bright font-bold bg-sky/10 dark:bg-sky/15"
        : "text-gray-body hover:text-sky-deep dark:text-slate-300 dark:hover:text-white hover:bg-powder/60 dark:hover:bg-white/5"
    }`;

  const mobileLink = (active: boolean) =>
    `group flex items-center gap-3 px-3.5 py-3 rounded-lg min-h-[44px] text-sm font-semibold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-deep ${
      active
        ? "bg-sky/15 text-sky-deep dark:text-sky-bright font-bold"
        : "text-blue-ink dark:text-slate-200 hover:bg-powder/80 dark:hover:bg-white/5 hover:text-sky-deep"
    }`;

  const position = variant === "home" ? "fixed top-0 inset-x-0" : "sticky top-0";

  return (
    <div className={`${position} z-50 ${className}`}>
      <header className="w-full bg-white/95 dark:bg-[#0A0D12]/95 backdrop-blur-md border-b border-sky/15 dark:border-white/10 transition-colors">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 sm:py-2.5 flex items-center justify-between gap-3 sm:gap-4">
          {/* Logo */}
          <Link
            href="/"
            onClick={handleLogoClick}
            className="flex items-center gap-2 shrink-0 group transition-transform duration-150 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-deep rounded-md p-1 -ml-1"
            aria-label={t("home")}
          >
            <div className="relative h-10 w-8 sm:h-11 sm:w-9 aspect-[207/268] shrink-0 flex items-center justify-center">
              <Image
                src="/images/logo.png"
                alt="Domner Logo"
                width={40}
                height={40}
                priority
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-display text-xl font-extrabold text-[#5B9DA2] tracking-tight hidden sm:block">
              DOMNER
            </span>
          </Link>

          {/* Desktop Navigation (Visible on lg >= 1024px) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 text-sm font-semibold" aria-label={t("main")}>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.key}
                href={link.href}
                className={desktopLink(activeNav === link.key)}
                aria-current={activeNav === link.key ? "page" : undefined}
              >
                {link.label}
                {lockMark(link, true)}
              </Link>
            ))}

            {/* Distinctive Verify / Trust Badge */}
            <Link
              href="/verify"
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-deep ${
                activeNav === "verify"
                  ? "bg-sky-deep text-white shadow-xs"
                  : "bg-sitomo/80 dark:bg-sitomo/25 text-sky-deep dark:text-sky-bright hover:bg-sitomo border border-sky/25"
              }`}
              aria-current={activeNav === "verify" ? "page" : undefined}
              title={t("askToCheckScholarship")}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("verify")}</span>
              <UnreadBadge count={unread} />
            </Link>
          </nav>

          {/* Right Actions: Theme Toggle, Language Switcher, Account / Sign In, Mobile Menu Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Theme Toggle Button (44x44 tap target) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={mounted && theme === "dark" ? tCommon("switchToLightMode") : tCommon("switchToDarkMode")}
              title={mounted && theme === "dark" ? tCommon("switchToLightMode") : tCommon("switchToDarkMode")}
              className="w-10 h-10 rounded-full flex items-center justify-center text-blue-ink dark:text-slate-200 hover:bg-sitomo dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-deep"
            >
              {mounted ? (
                theme === "dark" ? (
                  <Sun className="w-4.5 h-4.5 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="w-4.5 h-4.5 text-slate-700" aria-hidden="true" />
                )
              ) : (
                <span className="w-4.5 h-4.5 block" aria-hidden="true" />
              )}
            </button>

            {/* Desktop Language Switcher */}
            <div className="hidden sm:flex items-center bg-white dark:bg-[#161F28] border border-sky/20 dark:border-white/15 rounded-md text-xs font-bold overflow-hidden p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => switchLocale("en")}
                aria-label="English"
                title="English"
                aria-pressed={locale === "en"}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] transition-colors cursor-pointer ${
                  locale === "en"
                    ? "bg-sky-deep text-white shadow-2xs"
                    : "text-gray-soft hover:text-sky-deep dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                <UKFlag className="w-4 h-2.5 rounded-[1px] shrink-0" />
                <span>EN</span>
              </button>
              <button
                type="button"
                onClick={() => switchLocale("km")}
                aria-label="ខ្មែរ"
                title="ខ្មែរ"
                aria-pressed={locale === "km"}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] transition-colors cursor-pointer font-khmer ${
                  locale === "km"
                    ? "bg-sky-deep text-white shadow-2xs"
                    : "text-gray-soft hover:text-sky-deep dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                <CambodiaFlag className="w-4 h-2.5 rounded-[1px] shrink-0" />
                <span>ខ្មែរ</span>
              </button>
            </div>

            {/* Desktop User Account or Sign In */}
            {loading ? (
              <div className="hidden sm:inline-flex items-center h-10 w-[88px] rounded-full bg-sky/15 animate-pulse" />
            ) : user ? (
              <div ref={accountRef} className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  aria-label={t("yourAccount")}
                  className="flex items-center gap-1.5 rounded-full p-1 pr-2 hover:bg-sitomo dark:hover:bg-white/10 transition-colors cursor-pointer border border-sky/20 dark:border-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-deep"
                >
                  <Avatar user={user} size={32} className="text-sm" />
                  <ChevronDown className="w-3.5 h-3.5 text-gray-soft" aria-hidden="true" />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-3 w-64 bg-white dark:bg-[#161F28] rounded-xl border border-sky/15 dark:border-white/10 p-2 text-sm font-semibold shadow-xl animate-in fade-in zoom-in-95 duration-150 z-50"
                  >
                    <div className="px-3 py-2.5 mb-1 border-b border-sky/10 dark:border-white/10">
                      <p className="font-bold text-blue-ink dark:text-white truncate">{user.name}</p>
                      <p className="text-xs text-gray-soft dark:text-slate-400 font-medium truncate">{user.email}</p>
                    </div>
                    <Link
                      href="/verify"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-md transition-colors duration-150 ease-out ${
                        activeNav === "verify"
                          ? "bg-sky/15 text-sky-deep dark:text-sky-bright font-bold"
                          : "text-blue-ink dark:text-slate-200 hover:bg-powder dark:hover:bg-white/5 hover:text-sky-deep"
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-sky-deep dark:text-sky-bright" />
                      <span className="flex-1">{t("myCheckRequests")}</span>
                      <UnreadBadge count={unread} />
                    </Link>
                    <Link
                      href="/saved"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-md transition-colors duration-150 ease-out ${
                        activeNav === "saved"
                          ? "bg-sky/15 text-sky-deep dark:text-sky-bright font-bold"
                          : "text-blue-ink dark:text-slate-200 hover:bg-powder dark:hover:bg-white/5 hover:text-sky-deep"
                      }`}
                    >
                      <Bookmark className="w-4 h-4 text-sky-deep dark:text-sky-bright" />
                      {t("saved")}
                    </Link>
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-md transition-colors duration-150 ease-out ${
                        activeNav === "profile"
                          ? "bg-sky/15 text-sky-deep dark:text-sky-bright font-bold"
                          : "text-blue-ink dark:text-slate-200 hover:bg-powder dark:hover:bg-white/5 hover:text-sky-deep"
                      }`}
                    >
                      <UserCircle className="w-4 h-4 text-sky-deep dark:text-sky-bright" />
                      {t("profile")}
                    </Link>
                    {isAdmin && (
                      <Link
                        href="/admin"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-md text-blue-ink dark:text-slate-200 hover:bg-powder dark:hover:bg-white/5 transition-colors duration-150 ease-out"
                      >
                        <LayoutDashboard className="w-4 h-4 text-sky-deep dark:text-sky-bright" />
                        {t("adminDashboard")}
                      </Link>
                    )}
                    <SignOutButton variant="block" className="mt-1" onClick={closeMenus} />
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/auth/signin"
                className="hidden sm:inline-flex items-center rounded-md bg-[#7AB3B7] px-4 sm:px-5 py-2 text-sm font-bold text-white hover:bg-[#68A1A5] transition-colors duration-150 ease-out shadow-2xs"
              >
                {tCommon("signIn")}
              </Link>
            )}

            {/* Mobile Hamburger Menu Button (min 44x44px hit area) */}
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="lg:hidden relative w-11 h-11 rounded-lg flex items-center justify-center text-blue-ink dark:text-slate-200 hover:bg-sitomo dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-deep"
              aria-label={menuOpen ? t("closeMenu") : t("openMenu")}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              {!menuOpen && unread > 0 && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-sky-deep ring-2 ring-white dark:ring-[#0A0D12]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ── Accessible Mobile Slide-Over Drawer with Backdrop Scrim ── */}
      {/* Backdrop Scrim */}
      <div
        data-lenis-prevent="true"
        className={`fixed inset-0 bg-slate-950/60 dark:bg-black/80 backdrop-blur-xs z-50 lg:hidden transition-opacity duration-300 ease-in-out touch-none ${
          menuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        id="mobile-nav-drawer"
        data-lenis-prevent="true"
        role="dialog"
        aria-modal="true"
        aria-label={t("main")}
        className={`fixed top-0 right-0 bottom-0 w-[86vw] max-w-[350px] bg-white dark:bg-[#11171E] z-50 lg:hidden shadow-2xl flex flex-col border-l border-sky/15 dark:border-white/10 transition-transform duration-300 ease-out overscroll-contain touch-pan-y ${
          menuOpen ? "translate-x-0" : "translate-x-full pointer-events-none"
        }`}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-sky/15 dark:border-white/10 shrink-0">
          <Link
            href="/"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2 cursor-pointer"
            aria-label={t("home")}
          >
            <div className="relative h-9 w-7 aspect-[207/268] shrink-0 flex items-center justify-center">
              <Image
                src="/images/logo.png"
                alt="Domner Logo"
                width={36}
                height={36}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-display font-extrabold text-lg text-[#5B9DA2] tracking-tight">
              DOMNER
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-blue-ink dark:text-slate-300 hover:bg-sitomo dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={t("closeMenu")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Scrollable Content */}
        <div 
          data-lenis-prevent="true"
          className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 py-4 space-y-5"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* Section: Explore Pathways */}
          <div>
            <p className="px-3.5 text-[11px] font-extrabold uppercase tracking-wider text-gray-soft dark:text-slate-400 mb-2">
              {t("main")}
            </p>
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.key}
                  href={link.href}
                  className={mobileLink(activeNav === link.key)}
                  onClick={() => setMenuOpen(false)}
                >
                  <link.icon className="w-4 h-4 text-sky-deep dark:text-sky-bright shrink-0" />
                  <span className="flex-1">{link.label}</span>
                  {lockMark(link)}
                </Link>
              ))}
            </div>
          </div>

          {/* Section: Trust & Verification */}
          <div className="pt-2 border-t border-sky/10 dark:border-white/10">
            <p className="px-3.5 text-[11px] font-extrabold uppercase tracking-wider text-gray-soft dark:text-slate-400 mb-2">
              {tCommon("aboutThisInformation") || "Verification & Saved"}
            </p>
            <div className="flex flex-col gap-1">
              <Link
                href="/verify"
                className={`group flex items-center gap-3 px-3.5 py-3 rounded-lg min-h-[44px] text-sm font-semibold transition-all duration-150 ease-out ${
                  activeNav === "verify"
                    ? "bg-sky-deep text-white font-bold"
                    : "bg-sitomo/60 dark:bg-sitomo/20 text-sky-deep dark:text-sky-bright hover:bg-sitomo border border-sky/20"
                }`}
                onClick={() => setMenuOpen(false)}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="flex-1">{t("isThisScholarshipReal")}</span>
                <UnreadBadge count={unread} />
              </Link>
              <Link
                href="/saved"
                className={mobileLink(activeNav === "saved")}
                onClick={() => setMenuOpen(false)}
              >
                <Bookmark className="w-4 h-4 text-sky-deep dark:text-sky-bright shrink-0" />
                <span>{t("saved")}</span>
              </Link>
            </div>
          </div>

          {/* Section: Language Switcher */}
          <div className="pt-3 border-t border-sky/10 dark:border-white/10">
            <div className="flex items-center gap-2 px-3.5 mb-2.5">
              <Globe className="w-4 h-4 text-gray-soft" />
              <span className="text-xs font-bold text-gray-soft">Language</span>
            </div>
            <div className="grid grid-cols-2 gap-2 px-1">
              <button
                type="button"
                onClick={() => switchLocale("en")}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer min-h-[44px] ${
                  locale === "en"
                    ? "bg-sky-deep text-white shadow-xs"
                    : "text-gray-body dark:text-slate-300 bg-powder dark:bg-white/5 hover:bg-sitomo"
                }`}
              >
                <UKFlag className="w-4 h-2.5 rounded-[1px] shrink-0" />
                <span>English</span>
              </button>
              <button
                type="button"
                onClick={() => switchLocale("km")}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-bold font-khmer transition-all cursor-pointer min-h-[44px] ${
                  locale === "km"
                    ? "bg-sky-deep text-white shadow-xs"
                    : "text-gray-body dark:text-slate-300 bg-powder dark:bg-white/5 hover:bg-sitomo"
                }`}
              >
                <CambodiaFlag className="w-4 h-2.5 rounded-[1px] shrink-0" />
                <span>ខ្មែរ</span>
              </button>
            </div>
          </div>
        </div>

        {/* Drawer Footer (User Authentication & Quick Profile) */}
        <div className="p-4 border-t border-sky/15 dark:border-white/10 bg-powder/50 dark:bg-[#161F28] shrink-0">
          {loading ? (
            <div className="h-10 w-full rounded-lg bg-sky/15 animate-pulse" />
          ) : user ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-3 px-1 py-1">
                <Avatar user={user} size={36} className="text-sm shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-blue-ink dark:text-white truncate">{user.name}</p>
                  <p className="text-[11px] text-gray-soft dark:text-slate-400 font-medium truncate">{user.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <Link
                  href="/profile"
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold border border-sky/25 dark:border-white/10 text-blue-ink dark:text-slate-200 hover:bg-powder dark:hover:bg-white/5"
                  onClick={() => setMenuOpen(false)}
                >
                  <UserCircle className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright" />
                  <span>{t("profile")}</span>
                </Link>
                {isAdmin ? (
                  <Link
                    href="/admin"
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold border border-sky/25 dark:border-white/10 text-blue-ink dark:text-slate-200 hover:bg-powder dark:hover:bg-white/5"
                    onClick={() => setMenuOpen(false)}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-sky-deep dark:text-sky-bright" />
                    <span>Admin</span>
                  </Link>
                ) : (
                  <SignOutButton variant="block" className="!py-2.5 !text-xs !rounded-lg" onClick={closeMenus} />
                )}
              </div>
              {isAdmin && <SignOutButton variant="block" className="mt-0.5 !py-2.5 !text-xs !rounded-lg" onClick={closeMenus} />}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/auth/signin"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center min-h-[44px] text-center rounded-lg border border-sky/30 px-3 py-2.5 font-bold text-xs sm:text-sm text-sky-deep dark:text-sky-bright hover:bg-sitomo/60 dark:hover:bg-white/5 transition-colors duration-150 ease-out"
              >
                {tCommon("signIn")}
              </Link>
              <Link
                href="/auth/signup"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center min-h-[44px] text-center rounded-lg bg-[#7AB3B7] px-3 py-2.5 font-bold text-xs sm:text-sm text-white hover:bg-[#68A1A5] transition-colors duration-150 ease-out shadow-xs"
              >
                {tCommon("createAccount")}
              </Link>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
