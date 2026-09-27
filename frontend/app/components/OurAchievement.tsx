"use client";

import { useState, useEffect, useRef, useMemo, useCallback, memo } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import confetti from "canvas-confetti";

/* ── Module-level constants — never recreated ──────────────── */

const STORAGE_URL = "https://k3gi8.upcloudobjects.com/domner-media/awards";
const IMAGE_COUNT = 49;
const CONFETTI_COLORS = ["#5B9DA2", "#A8D5D8", "#F9E04B", "#ffffff", "#b8e0e3", "#FFD700", "#FF6B6B", "#C0E8EA"];
const CONFETTI_WAVES: { opts: confetti.Options; delay: number }[] = [
  { opts: { particleCount: 120, angle: 60,  spread: 80,  origin: { x: 0,   y: 0.7 }, scalar: 1.2 }, delay: 0   },
  { opts: { particleCount: 120, angle: 120, spread: 80,  origin: { x: 1,   y: 0.7 }, scalar: 1.2 }, delay: 0   },
  { opts: { particleCount: 100, angle: 90,  spread: 100, origin: { x: 0.5, y: 0.8 }, scalar: 1.3 }, delay: 200 },
  { opts: { particleCount: 80,  angle: 55,  spread: 70,  origin: { x: 0.1, y: 0.6 }, scalar: 1.1 }, delay: 400 },
  { opts: { particleCount: 80,  angle: 125, spread: 70,  origin: { x: 0.9, y: 0.6 }, scalar: 1.1 }, delay: 400 },
  { opts: { particleCount: 160, angle: 90,  spread: 120, origin: { x: 0.5, y: 0.9 }, scalar: 1.4, ticks: 200 }, delay: 600 },
  { opts: { particleCount: 50,  angle: 80,  spread: 50,  origin: { x: 0.2, y: 0.3 }, scalar: 0.9, gravity: 0.6 }, delay: 800 },
  { opts: { particleCount: 50,  angle: 100, spread: 50,  origin: { x: 0.8, y: 0.3 }, scalar: 0.9, gravity: 0.6 }, delay: 800 },
];
const LAST_WAVE_DELAY = 800;

/* ── Utilities ─────────────────────────────────────────────── */

function preloadAndDecode(src: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const img = new window.Image();
    const timeout = setTimeout(resolve, 3500);
    img.src = src;
    if (typeof img.decode === "function") {
      img
        .decode()
        .then(() => {
          clearTimeout(timeout);
          resolve();
        })
        .catch(() => {
          clearTimeout(timeout);
          resolve();
        });
    } else {
      img.onload = () => {
        clearTimeout(timeout);
        resolve();
      };
      img.onerror = () => {
        clearTimeout(timeout);
        resolve();
      };
    }
  });
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ── AnimatedImageSlot (Permanent Dual-Buffer Crossfade) ───── */

interface SlotProps {
  src: string;
  direction: "left" | "center" | "right";
  inView: boolean;
  delay: number;
}

interface TransitionMotionPreset {
  name: string;
  getBaseTransform: (isTransitioning: boolean) => string;
  incomingInitial: string;
  incomingActive: string;
  easing: string;
}

const TRANSITION_PRESETS: TransitionMotionPreset[] = [
  // 1. Ken Burns Deep Focal Zoom In
  {
    name: "zoom-in",
    getBaseTransform: (t) => (t ? "scale(0.93)" : "scale(1)"),
    incomingInitial: "scale(1.10)",
    incomingActive: "scale(1.0)",
    easing: "cubic-bezier(0.25, 1, 0.5, 1)",
  },
  // 2. Ken Burns Expansion Zoom Out
  {
    name: "zoom-out",
    getBaseTransform: (t) => (t ? "scale(1.06)" : "scale(1)"),
    incomingInitial: "scale(0.92)",
    incomingActive: "scale(1.0)",
    easing: "cubic-bezier(0.25, 1, 0.5, 1)",
  },
  // 3. Lateral Sweep Left-to-Right
  {
    name: "sweep-left",
    getBaseTransform: (t) => (t ? "scale(0.96) translateX(22px)" : "scale(1) translateX(0px)"),
    incomingInitial: "scale(1.05) translateX(-26px)",
    incomingActive: "scale(1) translateX(0px)",
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 4. Lateral Sweep Right-to-Left
  {
    name: "sweep-right",
    getBaseTransform: (t) => (t ? "scale(0.96) translateX(-22px)" : "scale(1) translateX(0px)"),
    incomingInitial: "scale(1.05) translateX(26px)",
    incomingActive: "scale(1) translateX(0px)",
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 5. Vertical Elevation Rise (Upward Float)
  {
    name: "rise-up",
    getBaseTransform: (t) => (t ? "scale(0.96) translateY(-20px)" : "scale(1) translateY(0px)"),
    incomingInitial: "scale(1.04) translateY(26px)",
    incomingActive: "scale(1) translateY(0px)",
    easing: "cubic-bezier(0.2, 1, 0.3, 1)",
  },
  // 6. Vertical Cascade Drop (Downward Glide)
  {
    name: "drop-down",
    getBaseTransform: (t) => (t ? "scale(0.96) translateY(20px)" : "scale(1) translateY(0px)"),
    incomingInitial: "scale(1.04) translateY(-26px)",
    incomingActive: "scale(1) translateY(0px)",
    easing: "cubic-bezier(0.2, 1, 0.3, 1)",
  },
  // 7. Diagonal Glide (Top-Left to Bottom-Right)
  {
    name: "diagonal-nw",
    getBaseTransform: (t) => (t ? "scale(0.96) translate(16px, 16px)" : "scale(1) translate(0px, 0px)"),
    incomingInitial: "scale(1.05) translate(-20px, -20px)",
    incomingActive: "scale(1) translate(0px, 0px)",
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 8. Diagonal Glide (Bottom-Left to Top-Right)
  {
    name: "diagonal-sw",
    getBaseTransform: (t) => (t ? "scale(0.96) translate(16px, -16px)" : "scale(1) translate(0px, 0px)"),
    incomingInitial: "scale(1.05) translate(-20px, 20px)",
    incomingActive: "scale(1) translate(0px, 0px)",
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
];

interface LayerState {
  src: string;
  opacity: number;
  transform: string;
  zIndex: number;
  transition: string;
}

const AnimatedImageSlot = memo(function AnimatedImageSlot({
  src,
  direction,
  inView,
  delay,
}: SlotProps) {
  // Two permanent ping-pong layers — neither layer is ever destroyed from DOM
  const [layers, setLayers] = useState<[LayerState, LayerState]>([
    {
      src: src,
      opacity: 1,
      transform: "scale(1)",
      zIndex: 2,
      transition: "none",
    },
    {
      src: src,
      opacity: 0,
      transform: "scale(1)",
      zIndex: 1,
      transition: "none",
    },
  ]);

  const activeSlotRef = useRef<0 | 1>(0);
  const lastPresetRef = useRef(-1);
  const prevSrcRef = useRef(src);

  useEffect(() => {
    if (src === prevSrcRef.current) return;
    prevSrcRef.current = src;

    const currentActive = activeSlotRef.current;
    const incomingSlot = (1 - currentActive) as 0 | 1;

    // Pick a random transition preset, avoiding the exact same one back-to-back
    let nextPreset = Math.floor(Math.random() * TRANSITION_PRESETS.length);
    if (nextPreset === lastPresetRef.current) {
      nextPreset = (nextPreset + 1) % TRANSITION_PRESETS.length;
    }
    lastPresetRef.current = nextPreset;
    const preset = TRANSITION_PRESETS[nextPreset];

    // Stage 1: Load new image into the background/idle layer (completely invisible)
    setLayers((prev) => {
      const next = [...prev] as [LayerState, LayerState];
      next[incomingSlot] = {
        src: src,
        opacity: 0,
        transform: preset.incomingInitial,
        zIndex: 2,
        transition: "none",
      };
      next[currentActive] = {
        ...next[currentActive],
        zIndex: 1,
        transition: "none",
      };
      return next;
    });

    let raf1 = 0;
    let raf2 = 0;

    // Stage 2: In next render frame, animate both layers smoothly
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setLayers((prev) => {
          const next = [...prev] as [LayerState, LayerState];
          next[incomingSlot] = {
            ...next[incomingSlot],
            opacity: 1,
            transform: preset.incomingActive,
            zIndex: 2,
            transition: `transform 1000ms ${preset.easing}, opacity 900ms ease`,
          };
          next[currentActive] = {
            ...next[currentActive],
            opacity: 0,
            transform: preset.getBaseTransform(true),
            zIndex: 1,
            transition: `transform 1000ms ${preset.easing}, opacity 900ms ease`,
          };
          return next;
        });
      });
    });

    // Stage 3: After transition completes, lock the active slot without any unmounting
    const timer = setTimeout(() => {
      activeSlotRef.current = incomingSlot;
      setLayers((prev) => {
        const next = [...prev] as [LayerState, LayerState];
        next[incomingSlot] = {
          ...next[incomingSlot],
          transition: "none",
        };
        next[currentActive] = {
          ...next[currentActive],
          transition: "none",
        };
        return next;
      });
    }, 1050);

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearTimeout(timer);
    };
  }, [src]);

  const initialTranslateX = direction === "left" ? "-60px" : direction === "right" ? "60px" : "0px";

  return (
    <div
      style={{
        transform: inView ? "translateX(0) translateY(0)" : `translateX(${initialTranslateX}) translateY(30px)`,
        opacity: inView ? 1 : 0,
        transition: `transform 0.75s cubic-bezier(0.22,1,0.36,1) ${delay}ms, opacity 0.75s ease ${delay}ms`,
        willChange: "transform, opacity",
      }}
    >
      <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden shadow-md hover:shadow-lg border border-sky/20 dark:border-white/10 bg-neutral-100 dark:bg-slate-800 transition-all duration-300 isolate">
        {layers.map((layer, index) => (
          <div
            key={index}
            className="absolute inset-0 w-full h-full"
            style={{
              opacity: layer.opacity,
              transform: layer.transform,
              zIndex: layer.zIndex,
              transition: layer.transition,
              willChange: "transform, opacity",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={layer.src}
              alt="Achievement award"
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover select-none pointer-events-none"
            />
          </div>
        ))}

        {/* Subtle cinematic vignette sheen */}
        <div
          className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/20 via-transparent to-black/5 opacity-60 z-10"
          aria-hidden="true"
        />
      </div>
    </div>
  );
});

/* ── OurAchievement ────────────────────────────────────────── */

export default function OurAchievement() {
  const t = useTranslations("ourAchievement");

  const allImages = useMemo(
    () => Array.from({ length: IMAGE_COUNT }, (_, i) => `${STORAGE_URL}/award-${i + 1}.webp`),
    []
  );

  const [visible, setVisible] = useState<[number, number, number]>([0, 1, 2]);
  const visibleRef = useRef<[number, number, number]>([0, 1, 2]);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  // Refs hold mutable state that must NOT trigger re-renders
  const deckRef = useRef<number[]>([]);
  const isVisibleRef = useRef(false);
  const firedRef = useRef(false);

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

  /**
   * Single unified effect:
   * 1. Intersection observer → entrance animation + confetti (once) + slideshow pause/resume
   * 2. Slideshow intervals with offscreen pre-decoding to eliminate render hitches
   */
  useEffect(() => {
    if (typeof window === "undefined") return;

    const timers: ReturnType<typeof setTimeout>[] = [];

    /* --- Confetti ---------------------------------------- */
    function fireConfetti(): void {
      CONFETTI_WAVES.forEach(({ opts, delay }) => {
        const id = setTimeout(
          () => confetti({ ...opts, colors: CONFETTI_COLORS, disableForReducedMotion: true }),
          delay
        );
        timers.push(id);
      });
    }

    /* --- Slideshow with Pre-Decoding -------------------- */
    drawCard([0, 1, 2]);
    // Pre-decode initial candidates in browser cache
    for (let i = 0; i < 9; i++) {
      preloadAndDecode(allImages[i]);
    }

    async function cycle(colIndex: 0 | 1 | 2): Promise<void> {
      if (!isVisibleRef.current) return;
      const currentCards = visibleRef.current;
      const newIdx = drawCard(currentCards);
      const nextSrc = allImages[newIdx];

      // Pre-decode image before initiating state change
      await preloadAndDecode(nextSrc);

      if (!isVisibleRef.current) return;
      setVisible((prev) => {
        const next = [...prev] as [number, number, number];
        next[colIndex] = newIdx;
        visibleRef.current = next;
        return next;
      });
    }

    const i1 = setInterval(() => cycle(0), 4500);
    const i2 = setInterval(() => cycle(1), 6000);
    const i3 = setInterval(() => cycle(2), 7500);

    /* --- Intersection observer ---------------------------------- */
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          isVisibleRef.current = true;
          if (!firedRef.current) {
            firedRef.current = true;
            const id = setTimeout(() => {
              if ("requestIdleCallback" in window) {
                window.requestIdleCallback(() => fireConfetti(), { timeout: 500 });
              } else {
                fireConfetti();
              }
            }, 900);
            timers.push(id);
          }
        } else {
          isVisibleRef.current = false;
        }
      },
      { threshold: 0.15 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);

    /* --- Cleanup ----------------------------------------------- */
    return () => {
      observer.disconnect();
      clearInterval(i1);
      clearInterval(i2);
      clearInterval(i3);
      timers.forEach(clearTimeout);
      confetti.reset();
    };
  }, [allImages, drawCard]); // stable refs — effect runs once

  /* ── Render ────────────────────────────────────────────────── */
  return (
    <section ref={sectionRef} className="py-20 lg:py-24 bg-powder dark:bg-background-dark" id="achievement">
      <div className="max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-8">

        <div
          className="text-center mb-16 max-w-3xl mx-auto"
          style={{
            transform: inView ? "translateY(0)" : "translateY(40px)",
            opacity: inView ? 1 : 0,
            transition: "transform 0.7s cubic-bezier(0.22,1,0.36,1), opacity 0.7s ease",
            willChange: "transform, opacity",
          }}
        >
          <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-blue-ink dark:text-white tracking-tight">
            {t("title")}
            <br />
            <span className="text-[#5B9DA2] dark:text-sky-bright">{t("highlight")}</span>
          </h2>
          <p className="text-gray-body dark:text-slate-300 leading-relaxed mt-4 font-medium text-sm sm:text-base">
            {t("description")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10">
          <AnimatedImageSlot src={allImages[visible[0]]} direction="left"   inView={inView} delay={0}   />
          <AnimatedImageSlot src={allImages[visible[1]]} direction="center" inView={inView} delay={150} />
          <AnimatedImageSlot src={allImages[visible[2]]} direction="right"  inView={inView} delay={300} />
        </div>

      </div>
    </section>
  );
}
