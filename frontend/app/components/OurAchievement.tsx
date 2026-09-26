"use client";

import { useState, useEffect, useRef, useMemo, useCallback, memo } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import confetti from "canvas-confetti";

/* ── Constants (outside component — never recreated) ──────── */

const STORAGE_URL = "https://k3gi8.upcloudobjects.com/domner-media/awards";
const IMAGE_COUNT = 49;
const CONFETTI_COLORS = ["#5B9DA2", "#A8D5D8", "#F9E04B", "#ffffff", "#b8e0e3", "#FFD700", "#FF6B6B", "#C0E8EA"];

const CONFETTI_WAVES: confetti.Options[] = [
  { particleCount: 120, angle: 60,  spread: 80,  origin: { x: 0,   y: 0.7 }, scalar: 1.2 },
  { particleCount: 120, angle: 120, spread: 80,  origin: { x: 1,   y: 0.7 }, scalar: 1.2 },
  { particleCount: 100, angle: 90,  spread: 100, origin: { x: 0.5, y: 0.8 }, scalar: 1.3 },
  { particleCount: 80,  angle: 55,  spread: 70,  origin: { x: 0.1, y: 0.6 }, scalar: 1.1 },
  { particleCount: 80,  angle: 125, spread: 70,  origin: { x: 0.9, y: 0.6 }, scalar: 1.1 },
  { particleCount: 160, angle: 90,  spread: 120, origin: { x: 0.5, y: 0.9 }, scalar: 1.4, ticks: 200 },
  { particleCount: 50,  angle: 80,  spread: 50,  origin: { x: 0.2, y: 0.3 }, scalar: 0.9, gravity: 0.6 },
  { particleCount: 50,  angle: 100, spread: 50,  origin: { x: 0.8, y: 0.3 }, scalar: 0.9, gravity: 0.6 },
];

// Wave timings (ms) — matched index-for-index with CONFETTI_WAVES
const WAVE_DELAYS = [0, 0, 200, 400, 400, 600, 800, 800];

/** Silently preloads an image into the browser cache */
function preloadImage(src: string): void {
  if (typeof window === "undefined") return;
  const img = new window.Image();
  img.src = src;
}

/** Fisher-Yates shuffle (in-place) */
function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ── AnimatedImageSlot ─────────────────────────────────────── */

interface SlotProps {
  src: string;
  direction: "left" | "center" | "right";
  inView: boolean;
  delay: number;
}

/**
 * Single image column with:
 * - Scroll-in entrance (slide + fade)
 * - True crossfade between images (two stacked layers, no blank gap)
 */
const AnimatedImageSlot = memo(function AnimatedImageSlot({ src, direction, inView, delay }: SlotProps) {
  const [layers, setLayers] = useState<[string, string]>([src, src]);
  const [topVisible, setTopVisible] = useState(true);

  useEffect(() => {
    setLayers(([, current]) => [current, src]);
    setTopVisible(false);
    // Double-rAF so the new image is mounted before we fade it in
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => setTopVisible(true))
    );
    return () => cancelAnimationFrame(raf);
  }, [src]);

  const translateX = direction === "left" ? "-60px" : direction === "right" ? "60px" : "0px";

  return (
    <div
      style={{
        transform: inView ? "translateX(0) translateY(0)" : `translateX(${translateX}) translateY(30px)`,
        opacity: inView ? 1 : 0,
        // Only GPU-composited properties — guaranteed 60 fps
        transition: `transform 0.75s cubic-bezier(0.22,1,0.36,1) ${delay}ms, opacity 0.75s ease ${delay}ms`,
        willChange: "transform, opacity",
      }}
    >
      <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden shadow-lg border border-sky/15 bg-neutral-100">
        {/* Bottom layer — outgoing image stays visible throughout */}
        <Image
          src={layers[0]}
          alt="Achievement award"
          fill
          unoptimized
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
        {/* Top layer — incoming image fades in on top */}
        <Image
          key={layers[1]}
          src={layers[1]}
          alt="Achievement award"
          fill
          unoptimized
          style={{ willChange: "opacity" }}
          className={`object-cover transition-opacity duration-[1200ms] ease-in-out ${
            topVisible ? "opacity-100" : "opacity-0"
          }`}
          sizes="(max-width: 768px) 100vw, 33vw"
        />
      </div>
    </div>
  );
});

/* ── OurAchievement ────────────────────────────────────────── */

export default function OurAchievement() {
  const t = useTranslations("ourAchievement");

  /** Stable array — useMemo so it's never recreated on re-render */
  const allImages = useMemo(
    () => Array.from({ length: IMAGE_COUNT }, (_, i) => `${STORAGE_URL}/award-${i + 1}.webp`),
    []
  );

  const [visible, setVisible] = useState<[number, number, number]>([0, 1, 2]);
  const [inView, setInView] = useState(false);
  const deckRef = useRef<number[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const isVisibleRef = useRef(false);

  /** Draw the next non-visible card from the shared shuffled deck */
  const drawCard = useCallback((currentVisible: readonly number[]): number => {
    if (deckRef.current.length === 0) {
      deckRef.current = shuffle(
        Array.from({ length: IMAGE_COUNT }, (_, i) => i).filter(
          (i) => !currentVisible.includes(i)
        )
      );
    }
    return deckRef.current.pop()!;
  }, []);

  /* ── Confetti (Web Worker + OffscreenCanvas) ─────────────── */
  useEffect(() => {
    let fired = false;
    let canvasEl: HTMLCanvasElement | null = null;
    let shoot: confetti.CreateTypes | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];

    function setupCanvas(): void {
      canvasEl = document.createElement("canvas");
      canvasEl.style.cssText =
        "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;";
      document.body.appendChild(canvasEl);

      shoot = confetti.create(canvasEl, {
        resize: true,
        useWorker: typeof OffscreenCanvas !== "undefined", // off main thread when supported
        disableForReducedMotion: true,                     // respects prefers-reduced-motion
      });
    }

    function fireConfetti(): void {
      if (!shoot) return;
      CONFETTI_WAVES.forEach((opts, i) => {
        const t = setTimeout(
          () => shoot!({ ...opts, colors: CONFETTI_COLORS }),
          WAVE_DELAYS[i]
        );
        timers.push(t);
      });
      // Tear down canvas 1 s after last wave finishes
      const cleanup = setTimeout(() => {
        canvasEl?.remove();
        canvasEl = null;
        shoot = null;
      }, WAVE_DELAYS[WAVE_DELAYS.length - 1] + 3000);
      timers.push(cleanup);
    }

    setupCanvas();

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          isVisibleRef.current = true;
          if (!fired) {
            fired = true;
            // Wait for slide-in (750ms) to complete, then use idle time
            const t = setTimeout(() => {
              if ("requestIdleCallback" in window) {
                window.requestIdleCallback(() => fireConfetti(), { timeout: 500 });
              } else {
                fireConfetti();
              }
            }, 900);
            timers.push(t);
          }
        } else {
          isVisibleRef.current = false;
        }
      },
      { threshold: 0.15 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);

    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
      canvasEl?.remove();
    };
  }, []); // no deps — everything used is module-level or ref-based

  /* ── Slideshow deck ──────────────────────────────────────── */
  useEffect(() => {
    // Prime deck and preload first wave of images
    drawCard([0, 1, 2]);
    allImages.slice(0, 9).forEach(preloadImage);

    function cycle(colIndex: 0 | 1 | 2): void {
      if (!isVisibleRef.current) return; // paused when off-screen
      setVisible((prev) => {
        const next = [...prev] as [number, number, number];
        const newIdx = drawCard(prev);
        next[colIndex] = newIdx;
        preloadImage(allImages[newIdx]); // silently cache next image
        return next;
      });
    }

    const i1 = setInterval(() => cycle(0), 4500);
    const i2 = setInterval(() => cycle(1), 6000);
    const i3 = setInterval(() => cycle(2), 7500);
    return () => { clearInterval(i1); clearInterval(i2); clearInterval(i3); };
  }, [allImages, drawCard]);

  /* ── Render ──────────────────────────────────────────────── */
  return (
    <section ref={sectionRef} className="py-20 lg:py-24 bg-powder" id="achievement">
      <div className="max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-8">

        {/* Title — fades up */}
        <div
          className="text-center mb-16 max-w-3xl mx-auto"
          style={{
            transform: inView ? "translateY(0)" : "translateY(40px)",
            opacity: inView ? 1 : 0,
            transition: "transform 0.7s cubic-bezier(0.22,1,0.36,1), opacity 0.7s ease",
            willChange: "transform, opacity",
          }}
        >
          <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-blue-ink tracking-tight">
            {t("title")}
            <br />
            <span className="text-[#5B9DA2]">{t("highlight")}</span>
          </h2>
          <p className="text-gray-body leading-relaxed mt-4 font-medium text-sm sm:text-base">
            {t("description")}
          </p>
        </div>

        {/* 3 columns — slide in from left / bottom / right */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10">
          <AnimatedImageSlot src={allImages[visible[0]]} direction="left"   inView={inView} delay={0}   />
          <AnimatedImageSlot src={allImages[visible[1]]} direction="center" inView={inView} delay={150} />
          <AnimatedImageSlot src={allImages[visible[2]]} direction="right"  inView={inView} delay={300} />
        </div>

      </div>
    </section>
  );
}
