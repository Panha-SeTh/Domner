"use client";

import { useEffect, useState, useRef } from "react";
import { useLenis } from "@/app/context/LenisContext";
import { X, QrCode, Smartphone, Sparkles, CheckCircle2 } from "lucide-react";
import { GenerateAbaQrResponse, checkPaymentStatus } from "@/app/lib/api";
import Image from "next/image";
import { useTranslations } from "next-intl";

export interface AbaQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrData: GenerateAbaQrResponse["data"] | null;
  tranId: string | null;
}

export default function AbaQrModal({ isOpen, onClose, qrData, tranId }: AbaQrModalProps) {
  const lenis = useLenis();
  const t = useTranslations("payment");
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "paid" | "expired">("pending");
  const [timeLeft, setTimeLeft] = useState(300);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setPaymentStatus("pending");
      setTimeLeft(300);
    }
  }, [isOpen, qrData]);

  // Countdown timer logic
  useEffect(() => {
    if (!isOpen || paymentStatus !== "pending") return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPaymentStatus("expired");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen, paymentStatus]);

  // Polling logic
  useEffect(() => {
    if (!isOpen || !qrData || !tranId || paymentStatus !== "pending") {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      return;
    }

    pollIntervalRef.current = setInterval(async () => {
      try {
        const res = await checkPaymentStatus(tranId);
        if (res.status === "PAID" || res.status === "COMPLETED") {
          setPaymentStatus("paid");
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 3000);

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [isOpen, qrData, tranId, paymentStatus]);

  useEffect(() => {
    if (isOpen) {
      lenis?.stop();
    } else {
      lenis?.start();
    }
    return () => {
      lenis?.start();
    };
  }, [isOpen, lenis]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !qrData) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div
        data-lenis-prevent
        className="bg-transparent rounded-xl max-w-sm sm:max-w-md w-full relative flex flex-col items-center animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute -top-12 right-0 w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/30 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Conditionally Render QR or Success */}
        {paymentStatus === "paid" ? (
          <div className="bg-white dark:bg-[#11171E] w-full p-8 rounded-2xl border border-sky/20 dark:border-white/10 shadow-2xl flex flex-col items-center justify-center py-10 animate-in zoom-in-50 duration-500">
            <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/50 rounded-full flex items-center justify-center mb-5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-12 h-12" />
            </div>
            <h4 className="font-display text-2xl font-extrabold text-blue-ink dark:text-white mb-2">
              {t("paymentSuccessful")}
            </h4>
            <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-8 text-center max-w-xs leading-relaxed">
              {t("subscriptionActivated")}
            </p>
            <button
              onClick={() => {
                onClose();
                window.location.reload();
              }}
              className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
            >
              {t("continue")}
            </button>
          </div>
        ) : paymentStatus === "expired" ? (
          <div className="bg-white dark:bg-[#11171E] w-full p-8 rounded-2xl border border-sky/20 dark:border-white/10 shadow-2xl flex flex-col items-center justify-center py-10 animate-in zoom-in-50 duration-500">
            <div className="w-20 h-20 bg-red-100 dark:bg-red-950/50 rounded-full flex items-center justify-center mb-5 text-red-600 dark:text-red-400">
              <X className="w-12 h-12" />
            </div>
            <h4 className="font-display text-2xl font-extrabold text-blue-ink dark:text-white mb-2 text-center">
              {t("qrExpired")}
            </h4>
            <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-8 text-center max-w-xs leading-relaxed">
              {t("pleaseTryAgain")}
            </p>
            <button
              onClick={onClose}
              className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
            >
              {t("done")}
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#11171E] w-full p-6 rounded-2xl border border-sky/20 dark:border-white/10 shadow-2xl flex flex-col items-center justify-center relative">
            
            <div className="bg-white p-2 rounded-xl shadow-sm border border-black/5 relative overflow-hidden flex flex-col items-center justify-center mb-6">
              <div className="relative w-[280px] sm:w-[320px] aspect-[4/5]">
                <Image 
                  src={qrData.qrImage}
                  alt="ABA KHQR"
                  fill
                  className="object-contain"
                  unoptimized
                />
              </div>
            </div>

            <div className="w-full flex flex-col items-center space-y-5">
              <div className="flex items-center gap-2 text-sm font-bold text-blue-ink dark:text-white">
                <div className="w-4 h-4 rounded-full border-2 border-sky-deep/20 border-t-sky-deep animate-spin" />
                <span>{t("expiresIn")}: <span className="text-sky-deep dark:text-sky-bright font-extrabold ml-1">{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span></span>
              </div>
              
              {qrData.abapay_deeplink && (
                <a
                  href={qrData.abapay_deeplink}
                  className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-[#005E7E] hover:bg-[#004A63] text-white shadow-sm transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  {t("payWithAba")}
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
