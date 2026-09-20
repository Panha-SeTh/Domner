"use client";

import { useEffect } from "react";
import { useLenis } from "@/app/context/LenisContext";
import { X, Smartphone, CreditCard, Sparkles } from "lucide-react";

export interface PaymentOptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAba: () => void;
  onSelectManual: () => void;
}

export default function PaymentOptionsModal({ isOpen, onClose, onSelectAba, onSelectManual }: PaymentOptionsModalProps) {
  const lenis = useLenis();

  useEffect(() => {
    if (isOpen) lenis?.stop();
    else lenis?.start();
    return () => lenis?.start();
  }, [isOpen, lenis]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-[#11171E] rounded-lg max-w-sm sm:max-w-md w-full p-6 sm:p-8 relative border border-sky/20 dark:border-white/10 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-sitomo/60 dark:bg-white/10 flex items-center justify-center text-blue-ink dark:text-white hover:bg-sitomo dark:hover:bg-white/20 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 className="font-display text-xl sm:text-2xl font-extrabold text-blue-ink dark:text-white mb-2">
          Choose Payment Method
        </h3>
        <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-8">
          Select how you would like to complete your payment.
        </p>

        <div className="flex flex-col gap-3 w-full">
          <button
            onClick={onSelectAba}
            className="w-full flex items-center p-4 rounded-xl border border-sky/30 dark:border-white/10 hover:border-sky-deep dark:hover:border-sky-bright hover:bg-sky/5 dark:hover:bg-white/5 transition-all text-left group"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mr-4 group-hover:scale-110 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-blue-ink dark:text-white text-sm">Autopayment (Test)</p>
              <p className="text-xs text-gray-body dark:text-gray-400 mt-0.5">Instant activation via ABA PayWay</p>
            </div>
          </button>

          <button
            onClick={onSelectManual}
            className="w-full flex items-center p-4 rounded-xl border border-sky/30 dark:border-white/10 hover:border-sky-deep dark:hover:border-sky-bright hover:bg-sky/5 dark:hover:bg-white/5 transition-all text-left group"
          >
            <div className="w-10 h-10 rounded-full bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center text-sky-deep dark:text-sky-bright mr-4 group-hover:scale-110 transition-transform">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-blue-ink dark:text-white text-sm">Pay with our team</p>
              <p className="text-xs text-gray-body dark:text-gray-400 mt-0.5">Manual transfer and receipt upload</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
