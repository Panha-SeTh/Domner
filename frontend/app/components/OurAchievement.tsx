"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

// Preloads an image in the background so it's ready before being shown
function preloadImage(src: string) {
  if (typeof window === "undefined") return;
  const img = new window.Image();
  img.src = src;
}

const AnimatedImageSlot = ({
  images,
  currentIndex,
}: {
  images: string[];
  currentIndex: number;
}) => {
  const [displayed, setDisplayed] = useState(currentIndex);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (currentIndex === displayed) return;

    // Fade out current, then swap image, then fade in
    setFading(true);
    const swap = setTimeout(() => {
      setDisplayed(currentIndex);
      setFading(false);
    }, 600); // half of transition duration

    return () => clearTimeout(swap);
  }, [currentIndex]); // eslint-disable-line

  return (
    <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden shadow-lg border border-sky/15 bg-white/60">
      <Image
        key={images[displayed]}
        src={images[displayed]}
        alt="Achievement"
        fill
        unoptimized
        priority={false}
        className={`object-cover transition-opacity duration-700 ease-in-out ${
          fading ? "opacity-0" : "opacity-100"
        }`}
        sizes="(max-width: 768px) 100vw, 33vw"
      />
    </div>
  );
};

export default function OurAchievement() {
  const t = useTranslations("ourAchievement");
  const STORAGE_URL = "https://k3gi8.upcloudobjects.com/domner-media/awards";
  const allImages = Array.from({ length: 49 }, (_, i) => `${STORAGE_URL}/award-${i + 1}.jpg`);

  const [visible, setVisible] = useState<number[]>([0, 1, 2]);
  const deckRef = useRef<number[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const isVisible = useRef(false);

  // Only run slideshow when section is in view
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

    // Prime the deck with initial 3 visible
    drawCard([0, 1, 2]);

    // Preload the first few images immediately so they're ready
    allImages.slice(0, 6).forEach(preloadImage);

    const cycle = (colIndex: number) => {
      setVisible(prev => {
        if (!isVisible.current) return prev; // pause when off-screen
        const next = [...prev];
        const newIdx = drawCard(prev);
        next[colIndex] = newIdx;
        // Preload the upcoming image silently in the background
        preloadImage(allImages[newIdx]);
        return next;
      });
    };

    const interval1 = setInterval(() => cycle(0), 4000);
    const interval2 = setInterval(() => cycle(1), 5500);
    const interval3 = setInterval(() => cycle(2), 7000);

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
          <AnimatedImageSlot images={allImages} currentIndex={visible[0]} />
          <AnimatedImageSlot images={allImages} currentIndex={visible[1]} />
          <AnimatedImageSlot images={allImages} currentIndex={visible[2]} />
        </div>
      </div>
    </section>
  );
}
