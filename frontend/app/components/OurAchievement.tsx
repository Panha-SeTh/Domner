"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import confetti from "canvas-confetti";

function preloadImage(src: string) {
  if (typeof window === "undefined") return;
  const img = new window.Image();
  img.src = src;
}

const AnimatedImageSlot = ({
  src,
  direction,
  inView,
  delay,
}: {
  src: string;
  direction: "left" | "center" | "right";
  inView: boolean;
  delay: number;
}) => {
  const [layers, setLayers] = useState<[string, string]>([src, src]);
  const [topVisible, setTopVisible] = useState(true);

  useEffect(() => {
    setLayers(([, current]) => [current, src]);
    setTopVisible(false);
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setTopVisible(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [src]);

  const translateX =
    direction === "left" ? "-60px" : direction === "right" ? "60px" : "0px";

  return (
    <div
      style={{
        transform: inView ? "translateX(0) translateY(0)" : `translateX(${translateX}) translateY(30px)`,
        opacity: inView ? 1 : 0,
        transition: `transform 0.75s cubic-bezier(0.22,1,0.36,1) ${delay}ms, opacity 0.75s ease ${delay}ms`,
      }}
    >
      <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden shadow-lg border border-sky/15 bg-neutral-100">
        {/* Bottom layer — old image */}
        <Image
          src={layers[0]}
          alt="Achievement"
          fill
          unoptimized
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
        {/* Top layer — new image, crossfades in */}
        <Image
          key={layers[1]}
          src={layers[1]}
          alt="Achievement"
          fill
          unoptimized
          className={`object-cover transition-opacity duration-[1200ms] ease-in-out ${
            topVisible ? "opacity-100" : "opacity-0"
          }`}
          sizes="(max-width: 768px) 100vw, 33vw"
        />
      </div>
    </div>
  );
};

export default function OurAchievement() {
  const t = useTranslations("ourAchievement");
  const STORAGE_URL = "https://k3gi8.upcloudobjects.com/domner-media/awards";
  const allImages = Array.from({ length: 49 }, (_, i) => `${STORAGE_URL}/award-${i + 1}.webp`);

  const [visible, setVisible] = useState<[number, number, number]>([0, 1, 2]);
  const [inView, setInView] = useState(false);
  const deckRef = useRef<number[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const isVisibleRef = useRef(false);

  // Trigger scroll-in animation + party popper + pause slideshow when off-screen
  useEffect(() => {
    let fired = false;
    let canvasEl: HTMLCanvasElement | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let workerConfetti: any = null;

    const colors = ["#5B9DA2", "#A8D5D8", "#F9E04B", "#ffffff", "#b8e0e3", "#FFD700", "#FF6B6B", "#C0E8EA"];

    const setupConfetti = async () => {
      // Create a full-screen canvas that sits on top of everything
      canvasEl = document.createElement("canvas");
      canvasEl.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;";
      document.body.appendChild(canvasEl);

      const supportsWorker = typeof OffscreenCanvas !== "undefined";

      // Use Web Worker mode if browser supports it — completely off main thread
      workerConfetti = confetti.create(canvasEl, {
        resize: true,
        useWorker: supportsWorker, // 🔑 off-main-thread physics
        disableForReducedMotion: true, // respect accessibility setting
      });
    };

    const fireConfetti = async () => {
      if (!workerConfetti) return;

      // Fire 5 waves — all physics runs in the Web Worker, never touching main thread
      workerConfetti({ particleCount: 120, angle: 60,  spread: 80, origin: { x: 0,   y: 0.7 }, colors, scalar: 1.2 });
      workerConfetti({ particleCount: 120, angle: 120, spread: 80, origin: { x: 1,   y: 0.7 }, colors, scalar: 1.2 });

      setTimeout(() => {
        workerConfetti({ particleCount: 100, angle: 90, spread: 100, origin: { x: 0.5, y: 0.8 }, colors, scalar: 1.3 });
      }, 200);

      setTimeout(() => {
        workerConfetti({ particleCount: 80, angle: 55,  spread: 70, origin: { x: 0.1, y: 0.6 }, colors, scalar: 1.1 });
        workerConfetti({ particleCount: 80, angle: 125, spread: 70, origin: { x: 0.9, y: 0.6 }, colors, scalar: 1.1 });
      }, 400);

      setTimeout(() => {
        workerConfetti({ particleCount: 160, angle: 90, spread: 120, origin: { x: 0.5, y: 0.9 }, colors, scalar: 1.4, ticks: 200 });
      }, 600);

      setTimeout(() => {
        workerConfetti({ particleCount: 50, angle: 80,  spread: 50, origin: { x: 0.2, y: 0.3 }, colors, scalar: 0.9, gravity: 0.6 });
        workerConfetti({ particleCount: 50, angle: 100, spread: 50, origin: { x: 0.8, y: 0.3 }, colors, scalar: 0.9, gravity: 0.6 });
      }, 800);

      // Clean up canvas after confetti is done
      setTimeout(() => {
        canvasEl?.remove();
        canvasEl = null;
        workerConfetti = null;
      }, 4000);
    };

    // Set up the worker canvas ahead of time
    setupConfetti();

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          isVisibleRef.current = true;
          if (!fired) {
            fired = true;
            // Fire after slide-in animation (750ms) finishes, using idle time
            setTimeout(() => {
              if ("requestIdleCallback" in window) {
                (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void })
                  .requestIdleCallback(() => fireConfetti(), { timeout: 500 });
              } else {
                fireConfetti();
              }
            }, 900);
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
      canvasEl?.remove();
    };
  }, []);

  useEffect(() => {
    const drawCard = (currentVisible: number[]) => {
      if (deckRef.current.length === 0) {
        let newDeck = Array.from({ length: allImages.length }, (_, i) => i)
          .filter(i => !currentVisible.includes(i));
        for (let i = newDeck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
        }
        deckRef.current = newDeck;
      }
      return deckRef.current.pop()!;
    };

    drawCard([0, 1, 2]);
    allImages.slice(0, 9).forEach(preloadImage);

    const cycle = (colIndex: 0 | 1 | 2) => {
      if (!isVisibleRef.current) return;
      setVisible(prev => {
        const next: [number, number, number] = [...prev] as [number, number, number];
        const newIdx = drawCard([...prev]);
        next[colIndex] = newIdx;
        preloadImage(allImages[newIdx]);
        return next;
      });
    };

    const interval1 = setInterval(() => cycle(0), 4500);
    const interval2 = setInterval(() => cycle(1), 6000);
    const interval3 = setInterval(() => cycle(2), 7500);

    return () => {
      clearInterval(interval1);
      clearInterval(interval2);
      clearInterval(interval3);
    };
  }, [allImages.length]); // eslint-disable-line

  return (
    <section ref={sectionRef} className="py-20 lg:py-24 bg-powder" id="achievement">
      <div className="max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-8">

        {/* Title block — fades up */}
        <div
          className="text-center mb-16 max-w-3xl mx-auto"
          style={{
            transform: inView ? "translateY(0)" : "translateY(40px)",
            opacity: inView ? 1 : 0,
            transition: "transform 0.7s cubic-bezier(0.22,1,0.36,1), opacity 0.7s ease",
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
