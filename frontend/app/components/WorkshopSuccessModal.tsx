"use client";

import { useEffect } from "react";
import { useLenis } from "@/app/context/LenisContext";
import { CheckCircle2, Send, X } from "lucide-react";
import { useLocale } from "next-intl";

export interface WorkshopSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  telegramUrl: string;
}

export default function WorkshopSuccessModal({ isOpen, onClose, telegramUrl }: WorkshopSuccessModalProps) {
  const lenis = useLenis();
  const locale = useLocale();
  const isKm = locale === "km";

  useEffect(() => {
    if (isOpen) lenis?.stop();
    else lenis?.start();
    return () => lenis?.start();
  }, [isOpen, lenis]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-[#11171E] rounded-2xl max-w-sm sm:max-w-md w-full p-8 relative border border-sky/20 dark:border-white/10 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-sitomo/50 dark:bg-white/10 flex items-center justify-center text-blue-ink dark:text-white hover:bg-sitomo dark:hover:bg-white/20 cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/50 rounded-full flex items-center justify-center mb-5 text-emerald-600 dark:text-emerald-400 relative">
          <CheckCircle2 className="w-12 h-12" />
        </div>
        
        <h3 className="font-display text-2xl font-extrabold text-blue-ink dark:text-white mb-2">
          {isKm ? "ការចុះឈ្មោះជោគជ័យ!" : "Registration Successful!"}
        </h3>
        <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-6 leading-relaxed">
          {isKm 
            ? "អ្នកបានចុះឈ្មោះសម្រាប់សិក្ខាសាលានេះដោយជោគជ័យ។ សូមចូលរួមក្នុងក្រុម Telegram របស់យើងដើម្បីទទួលបានតំណភ្ជាប់ Zoom និងព័ត៌មានថ្មីៗ!" 
            : "You have successfully registered for this workshop. Please join our Telegram group to receive the Zoom link and updates!"}
        </p>

        <a
          href={telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-[#7AB3B7] hover:bg-[#68A1A5] text-white shadow-sm transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          {isKm ? "ចូលរួមក្រុម Telegram" : "Join Telegram Group"}
        </a>
      </div>
    </div>
  );
}
