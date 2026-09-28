"use client";

import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

/* ── Team data (9 members) ─────────────────────────────────
   Drop photos in /public/images/team/<key>.webp (or .jpg)
──────────────────────────────────────────────────────────── */

interface TeamMember {
  key: string;
  image: string | null;
  initials: string;
  accentFrom: string;
  accentTo: string;
}

const TEAM: TeamMember[] = [
  { key: "seyha",    image: "/images/team/seyha.jpg",     initials: "SS", accentFrom: "#3F7377", accentTo: "#7AB3B7" },
  { key: "darren",  image: "/images/team/darren.PNG",  initials: "RK", accentFrom: "#5B9DA2", accentTo: "#A8D5D8" },
  { key: "keo",   image: "/images/team/keo.JPEG",   initials: "ML", accentFrom: "#326063", accentTo: "#5B9DA2" },
  { key: "thida",     image: "/images/team/thida.JPG",     initials: "DC", accentFrom: "#3F7377", accentTo: "#8DC4C8" },
  { key: "nith",  image: "/images/team/nith.jpg",  initials: "SM", accentFrom: "#7AB3B7", accentTo: "#C8E8EA" },
  { key: "panha",    image: "/images/team/panha.png",    initials: "VH", accentFrom: "#5B9DA2", accentTo: "#7AB3B7" },
  { key: "seth",  image: "/images/team/seth.jpg",  initials: "CT", accentFrom: "#3F7377", accentTo: "#A8D5D8" },
  { key: "lang",    image: "/images/team/lang.png",    initials: "BP", accentFrom: "#326063", accentTo: "#7AB3B7" },
  { key: "rith", image: "/images/team/rith.PNG", initials: "MH", accentFrom: "#5B9DA2", accentTo: "#C8E8EA" },
];

/* ── Card ──────────────────────────────────────────────── */

function TeamCard({
  member,
  t,
  inView,
  index,
}: {
  member: TeamMember;
  t: ReturnType<typeof useTranslations>;
  inView: boolean;
  index: number;
}) {
  const [imgError, setImgError] = useState(false);
  const showFallback = !member.image || imgError;
  const delay = index * 70;
  // 2-column layout: even index → from left, odd → from right
  const col = index % 2;
  const hiddenTransform = col === 0 ? "translateX(-70px)" : "translateX(70px)";

  return (
    <div
      style={{
        transform: inView ? "translateX(0) translateY(0)" : hiddenTransform,
        opacity: inView ? 1 : 0,
        transition: `transform 0.75s cubic-bezier(0.22,1,0.36,1) ${delay}ms, opacity 0.65s ease ${delay}ms`,
        willChange: "transform, opacity",
      }}
    >
      <div className="group flex flex-row items-center gap-5 bg-white dark:bg-slate-800 rounded-2xl border border-sky/15 dark:border-white/10 px-5 py-6
                      hover:border-sky/35 dark:hover:border-sky-bright/40 hover:shadow-lg transition-all duration-300">

        {/* ── Circular photo ── */}
        <div className="shrink-0 relative w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden
                        ring-2 ring-sky/20 dark:ring-white/10 group-hover:ring-sky/50 transition-all duration-300 bg-powder dark:bg-slate-700">
          {showFallback ? (
            <div
              className="w-full h-full flex items-center justify-center"
              style={{ background: `linear-gradient(135deg, ${member.accentFrom}, ${member.accentTo})` }}
            >
              <span className="text-white font-display font-extrabold text-2xl select-none">
                {member.initials}
              </span>
            </div>
          ) : (
            <Image
              src={member.image!}
              alt={t(`members.${member.key}.name`)}
              fill
              sizes="(max-width: 640px) 128px, 96px"
              className="object-cover object-top"
              onError={() => setImgError(true)}
            />
          )}
        </div>

        {/* ── Text ── */}
        <div className="flex-1 min-w-0">
          {/* Role — small, colored, above name */}
          <p
            className="text-xs font-bold uppercase tracking-widest mb-1"
            style={{ color: member.accentFrom }}
          >
            {t(`members.${member.key}.role`)}
          </p>

          {/* Name — bold, large */}
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-blue-ink dark:text-white leading-tight mb-2
                         group-hover:text-sky-deep dark:group-hover:text-sky-bright transition-colors duration-200">
            {t(`members.${member.key}.name`)}
          </h3>

          {/* Thin divider */}
          <div
            className="w-10 h-[2px] mb-3 rounded-full"
            style={{ background: `linear-gradient(90deg, ${member.accentFrom}, ${member.accentTo})` }}
          />

          {/* Description */}
          <p className="text-sm text-gray-body dark:text-slate-300 leading-relaxed font-medium">
            {t(`members.${member.key}.description`)}
          </p>
        </div>

      </div>
    </div>
  );
}

/* ── MeetOurTeam ───────────────────────────────────────── */

export default function MeetOurTeam() {
  const t = useTranslations("meetOurTeam");
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) { setInView(true); observer.disconnect(); }
      },
      { threshold: 0.08 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} className="py-20 lg:py-28 bg-powder/50 dark:bg-slate-900/60" id="team">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ── Header ───────────────────────────────────────── */}
        <div
          className="text-center mb-14 max-w-3xl mx-auto"
          style={{
            transform: inView ? "translateY(0)" : "translateY(40px)",
            opacity: inView ? 1 : 0,
            transition: "transform 0.75s cubic-bezier(0.22,1,0.36,1), opacity 0.7s ease",
          }}
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-slate-800 px-4 py-1.5 text-xs font-bold text-sky-deep dark:text-sky-bright border border-sky/20 dark:border-white/10 mb-5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-sky-deep animate-pulse" aria-hidden="true" />
            <span>{t("badge")}</span>
          </div>

          <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-blue-ink dark:text-white tracking-tight">
            {t("title")}
            <br />
            <span className="text-[#5B9DA2] dark:text-sky-bright">{t("highlight")}</span>
          </h2>

          <p className="text-gray-body dark:text-slate-300 leading-relaxed mt-5 font-medium text-sm sm:text-base max-w-2xl mx-auto">
            {t("description")}
          </p>
        </div>

        {/* ── Grid: 1 col mobile → 2 cols desktop ──────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-5">
          {TEAM.map((member, i) => (
            <TeamCard key={member.key} member={member} t={t} inView={inView} index={i} />
          ))}
        </div>

        {/* ── Footer note ───────────────────────────────────── */}
        <p
          className="text-center text-xs text-gray-soft dark:text-slate-400 font-medium mt-12"
          style={{
            opacity: inView ? 1 : 0,
            transition: "opacity 0.6s ease 650ms",
          }}
        >
          {t("footerNote")}
        </p>

      </div>
    </section>
  );
}
