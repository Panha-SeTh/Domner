"use client";

import { useEffect, useState, useRef } from "react";
import { useLenis } from "@/app/context/LenisContext";
import { X, CheckCircle2, Upload, Loader2, Image as ImageIcon } from "lucide-react";
import Image from "next/image";
import { submitManualPayment } from "@/app/lib/api";
import { useTranslations } from "next-intl";
import { PREMIUM_DURATION_OPTIONS } from "@/app/data/pricing";

/**
 * The QR image per plan, keyed off the prices in pricing.ts rather than
 * literals. The 6-month plan had been priced at $13.99 here and matched
 * against 14.99, so it fell through to an image that does not exist and the
 * modal showed a broken QR to anyone buying it. Derived this way, a price
 * change cannot silently desync the two again.
 */
const QR_BY_PRICE: Record<string, string> = Object.fromEntries(
  Object.values(PREMIUM_DURATION_OPTIONS).map((option) => [
    Number(option.price.replace("$", "")).toFixed(2),
    `/images/manual-qr-${option.duration}.jpg`,
  ])
);

export interface ManualPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  promoCode?: string;
  discountPercentage?: number;
}

export default function ManualPaymentModal({ isOpen, onClose, amount, promoCode, discountPercentage = 0 }: ManualPaymentModalProps) {
  const lenis = useLenis();
  const t = useTranslations("payment");
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [tranId, setTranId] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");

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

  // Reset state when opened
  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setTranId("");
      setReceiptFile(null);
      setReceiptPreview(null);
      setError("");
      setIsSubmitting(false);
    }
  }, [isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      setReceiptPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tranId.trim() && !receiptFile) {
      setError("Please provide either a Transaction ID or a Receipt Image.");
      return;
    }
    
    try {
      setIsSubmitting(true);
      setError("");
      await submitManualPayment({
        amount,
        providerTranId: tranId.trim(),
        receiptImage: receiptFile || undefined,
        promoCode
      });
      setIsSuccess(true);
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const finalAmount = amount * (1 - discountPercentage / 100);

  // Keyed on what is actually charged, not the list price. A static KHQR
  // encodes a fixed sum, so a discounted total legitimately has no QR — the
  // modal asks for a transfer and the reference instead of showing one for
  // the wrong amount.
  const qrSrc = QR_BY_PRICE[finalAmount.toFixed(2)];

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-[#11171E] rounded-lg max-w-sm sm:max-w-md w-full p-6 sm:p-8 relative border border-sky/20 dark:border-white/10 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col items-center max-h-[90vh] overflow-y-auto no-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-sitomo/60 dark:bg-white/10 flex items-center justify-center text-blue-ink dark:text-white hover:bg-sitomo dark:hover:bg-white/20 transition-colors cursor-pointer z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {isSuccess ? (
          <div className="flex flex-col items-center justify-center py-6 text-center animate-in zoom-in-50 duration-500">
            <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/50 rounded-full flex items-center justify-center mb-5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-12 h-12" />
            </div>
            <h4 className="font-display text-2xl font-extrabold text-blue-ink dark:text-white mb-2">
              {t("pendingApproval")}
            </h4>
            <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-8 text-center leading-relaxed">
              {t("paymentReceived")}
            </p>
            <button
              onClick={onClose}
              className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm transition-all text-center flex items-center justify-center gap-2 cursor-pointer"
            >
              {t("done")}
            </button>
          </div>
        ) : (
          <>
            <h3 className="font-display text-xl font-extrabold text-blue-ink dark:text-white mb-1">
              {t("payWithOurTeam")}
            </h3>
            <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-6 text-center">
              {t("totalAmount")} <span className="font-extrabold text-sky-deep dark:text-sky-bright ml-1">${finalAmount.toFixed(2)} USD</span>
            </p>

            {/* Static QR code for the selected plan */}
            <div className="bg-white p-2 rounded-xl border border-sky/20 dark:border-white/10 shadow-sm mb-6 flex flex-col items-center justify-center w-48 h-48 relative overflow-hidden">
              {qrSrc ? (
                <Image
                  src={qrSrc}
                  alt={`ABA KHQR for ${amount.toFixed(2)}`}
                  fill
                  className="object-contain"
                  unoptimized
                />
              ) : (
                // A promo code makes the total an arbitrary sum, which no
                // per-plan QR encodes. Fall back to the open QR and state the
                // amount, rather than a plan QR that would take the wrong one.
                <>
                  <Image
                    src="/images/manual-qr.jpg"
                    alt="ABA KHQR"
                    fill
                    className="object-contain"
                    unoptimized
                  />
                  <span className="absolute bottom-0 inset-x-0 bg-white/90 text-[10px] font-bold text-blue-ink text-center py-0.5">
                    Send ${finalAmount.toFixed(2)}
                  </span>
                </>
              )}
            </div>

            <form onSubmit={handleSubmit} className="w-full space-y-4">
              <div>
                <label className="block text-xs font-bold text-blue-ink dark:text-white mb-1">
                  {t("transactionId")}
                </label>
                <input
                  type="text"
                  placeholder={t("transactionIdPlaceholder")}
                  value={tranId}
                  onChange={(e) => setTranId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md border border-sky/25 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-blue-ink dark:text-white placeholder:text-gray-soft/70 focus:outline-none focus:ring-2 focus:ring-sky"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-blue-ink dark:text-white mb-1">
                  {t("uploadReceipt")}
                </label>
                <div 
                  className="w-full border-2 border-dashed border-sky/30 dark:border-white/20 rounded-md p-4 flex flex-col items-center justify-center cursor-pointer hover:bg-sky/5 dark:hover:bg-white/5 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {receiptPreview ? (
                    <div className="relative w-full h-32">
                      <Image src={receiptPreview} alt="Receipt preview" fill className="object-contain rounded-sm" unoptimized />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center text-gray-soft dark:text-gray-400">
                      <Upload className="w-6 h-6 mb-2" />
                      <span className="text-xs font-medium">{t("clickToUpload")}</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              {error && <p className="text-xs text-red-500 font-semibold text-center">{error}</p>}

              <button
                type="submit"
                disabled={isSubmitting || (!tranId.trim() && !receiptFile)}
                className="w-full mt-2 py-3.5 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm hover:shadow-md transition-all duration-150 text-center flex items-center justify-center gap-2 active:scale-98 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t("submitting")}</span>
                  </>
                ) : (
                  <span>{t("submitPayment")}</span>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
