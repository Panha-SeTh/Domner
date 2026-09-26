"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

// Silently preload an image so it's in the browser cache before we show it
function preloadImage(src: string) {
  if (typeof window === "undefined") return;
  const img = new window.Image();
  img.src = src;
}

/**
 * True crossfade: keeps 2 <Image> elements stacked.
 * The incoming image fades in on top while the outgoing one stays below.
 * No blank gap ever occurs.
 */
const AnimatedImageSlot = ({
  src,
}: {
  src: string;
}) => {
  // "layers" is always [bottom, top].  Top fades in; bottom is the old image.
  const [layers, setLayers] = useState<[string, string]>([src, src]);
  const [topVisible, setTopVisible] = useState(true);

  useEffect(() => {
    // When src changes, push old src to bottom and new src to top (invisible)
    setLayers(([, current]) => [current, src]);
    setTopVisible(false); // top starts invisible

    // Next tick: fade top in
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setTopVisible(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [src]);

  return (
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
  );
};

export default function OurAchievement() {
  const t = useTranslations("ourAchievement");
  const STORAGE_URL = "https://k3gi8.upcloudobjects.com/domner-media/awards";
  const allImages = Array.from({ length: 49 }, (_, i) => `${STORAGE_URL}/award-${i + 1}.webp`);

  const [visible, setVisible] = useState<[number, number, number]>([0, 1, 2]);
  const deckRef = useRef<number[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const isVisible = useRef(false);

  // Pause slideshow when section is scrolled out of view
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { isVisible.current = entry.isIntersecting; },
      { threshold: 0.1 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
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

    // Initialise deck and preload the first wave of images
    drawCard([0, 1, 2]);
    allImages.slice(0, 9).forEach(preloadImage);

    const cycle = (colIndex: 0 | 1 | 2) => {
      if (!isVisible.current) return;
      setVisible(prev => {
        const next: [number, number, number] = [...prev] as [number, number, number];
        const newIdx = drawCard([...prev]);
        next[colIndex] = newIdx;
        // Preload the NEXT image silently before it's needed
        preloadImage(allImages[newIdx]);
        return next;
      });
    };

    // Stagger columns so they never switch at the same time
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
        <div className="text-center mb-16 max-w-3xl mx-auto">
          <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-blue-ink tracking-tight">
            {t("title")}
            <br />
            <span className="text-[#5B9DA2]">{t("highlight")}</span>
          </h2>
          <p className="text-gray-body leading-relaxed mt-4 font-medium text-sm sm:text-base">
            {t("description")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10">
          <AnimatedImageSlot src={allImages[visible[0]]} />
          <AnimatedImageSlot src={allImages[visible[1]]} />
          <AnimatedImageSlot src={allImages[visible[2]]} />
        </div>
      </div>
    </section>
  );
}
