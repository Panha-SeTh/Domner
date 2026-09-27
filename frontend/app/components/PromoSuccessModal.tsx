"use client";

import { useEffect } from "react";
import { useLenis } from "@/app/context/LenisContext";
import { CheckCircle2, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";

export interface PromoSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PromoSuccessModal({ isOpen, onClose }: PromoSuccessModalProps) {
  const lenis = useLenis();
  const router = useRouter();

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
        router.push("/profile");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, router]);

  const handleDone = () => {
    onClose();
    router.push("/profile");
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={handleDone}
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-[#11171E] rounded-2xl max-w-sm sm:max-w-md w-full p-8 relative border border-sky/20 dark:border-white/10 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/50 rounded-full flex items-center justify-center mb-5 text-emerald-600 dark:text-emerald-400 relative">
          <CheckCircle2 className="w-12 h-12" />
          <Sparkles className="w-6 h-6 absolute -top-1 -right-1 text-yellow-400 animate-pulse" />
        </div>
        
        <h3 className="font-display text-2xl font-extrabold text-blue-ink dark:text-white mb-2">
          Success!
        </h3>
        <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-8 leading-relaxed">
          Your promo code has been applied successfully. You now have <strong>1 month of free Premium</strong> starting from today.
        </p>

        <button
          onClick={handleDone}
          className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
        >
          Enjoy your premium
        </button>
      </div>
    </div>
  );
}
