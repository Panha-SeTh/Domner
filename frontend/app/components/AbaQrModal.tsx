"use client";

import { useEffect, useState, useRef } from "react";
import { useLenis } from "@/app/context/LenisContext";
import { X, QrCode, Smartphone, Sparkles, CheckCircle2 } from "lucide-react";
import { GenerateAbaQrResponse, checkPaymentStatus } from "@/app/lib/api";
import Image from "next/image";

export interface AbaQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  qrData: GenerateAbaQrResponse["data"] | null;
  tranId: string | null;
}

export default function AbaQrModal({ isOpen, onClose, qrData, tranId }: AbaQrModalProps) {
  const lenis = useLenis();
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "paid">("pending");
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setPaymentStatus("pending");
    }
  }, [isOpen]);

  // Polling logic
  useEffect(() => {
    if (!isOpen || !qrData || !tranId || paymentStatus === "paid") {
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
              Payment Successful!
            </h4>
            <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-8 text-center max-w-xs leading-relaxed">
              Your subscription has been activated. Enjoy your Premium benefits!
            </p>
            <button
              onClick={() => {
                onClose();
                window.location.reload();
              }}
              className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
            >
              Continue
            </button>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl shadow-2xl bg-white border border-white/20 p-2 sm:p-4">
            <Image 
              src={qrData.qrImage}
              alt="ABA KHQR"
              width={400}
              height={550}
              className="w-full h-auto object-contain rounded-xl"
              unoptimized
            />
          </div>
        )}
      </div>
    </div>
  );
}
