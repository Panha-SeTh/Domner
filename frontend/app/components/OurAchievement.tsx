"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";

const AnimatedImageSlot = ({ images, currentIndex }: { images: string[]; currentIndex: number }) => {
  return (
    <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden shadow-lg border border-sky/15 bg-white">
      {images.map((src, index) => (
        <Image
          key={src}
          src={src}
          alt="Achievement"
          fill
          unoptimized
          className={`object-cover transition-opacity duration-1000 ease-in-out ${index === currentIndex ? "opacity-100" : "opacity-0"
            }`}
          sizes="(max-width: 768px) 100vw, 33vw"
        />
      ))}
    </div>
  );
};

export default function OurAchievement() {
  const t = useTranslations("ourAchievement");
  const STORAGE_URL = "https://k3gi8.upcloudobjects.com/domner-media/awards";
  const allImages = Array.from({ length: 49 }, (_, i) => `${STORAGE_URL}/award-${i + 1}.jpg`);

  const [visible, setVisible] = useState<number[]>([0, 1, 2]);
  const deckRef = useRef<number[]>([]);

  useEffect(() => {
    const drawCard = (currentVisible: number[]) => {
      if (deckRef.current.length === 0) {
        // Create a new deck, excluding the ones currently on screen to prevent duplicates
        let newDeck = Array.from({ length: allImages.length }, (_, i) => i).filter(i => !currentVisible.includes(i));

        // Shuffle the new deck
        for (let i = newDeck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
        }
        deckRef.current = newDeck;
      }
      return deckRef.current.pop()!;
    };

    // Draw initial cards to start the deck
    drawCard([0, 1, 2]);

    const interval1 = setInterval(() => {
      setVisible(prev => {
        const next = [...prev];
        next[0] = drawCard(prev);
        return next;
      });
    }, 3000);

    const interval2 = setInterval(() => {
      setVisible(prev => {
        const next = [...prev];
        next[1] = drawCard(prev);
        return next;
      });
    }, 3500);

    const interval3 = setInterval(() => {
      setVisible(prev => {
        const next = [...prev];
        next[2] = drawCard(prev);
        return next;
      });
    }, 4000);

    return () => {
      clearInterval(interval1);
      clearInterval(interval2);
      clearInterval(interval3);
    };
  }, [allImages.length]);

  return (
    <section className="py-20 lg:py-24 bg-powder" id="achievement">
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
