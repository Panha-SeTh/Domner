"use client";

import { useEffect } from "react";
import { useLenis } from "@/app/context/LenisContext";
import { X, Smartphone, CreditCard, Sparkles } from "lucide-react";

import { useState } from "react";
import { validatePromoCode, applyPromoCode } from "@/app/lib/api";
import { useTranslations } from "next-intl";

export interface PaymentOptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAba: (promoCode?: string) => void;
  onSelectManual: (promoCode?: string, discountPercentage?: number) => void;
  onApplyFreePromo: (promoCode: string) => Promise<void>;
}

export default function PaymentOptionsModal({ isOpen, onClose, onSelectAba, onSelectManual, onApplyFreePromo }: PaymentOptionsModalProps) {
  const lenis = useLenis();
  const t = useTranslations("payment");
  const [promoCode, setPromoCode] = useState("");
  const [promoCodeError, setPromoCodeError] = useState("");
  const [promoCodeSuccess, setPromoCodeSuccess] = useState("");
  const [discountPercentage, setDiscountPercentage] = useState<number | null>(null);
  const [isValidating, setIsValidating] = useState(false);

  useEffect(() => {
    if (isOpen) lenis?.stop();
    else lenis?.start();
    return () => lenis?.start();
  }, [isOpen, lenis]);

  useEffect(() => {
    if (!isOpen) return;
    setPromoCode("");
    setPromoCodeError("");
    setPromoCodeSuccess("");
    setDiscountPercentage(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleValidatePromo = async () => {
    if (!promoCode.trim()) return;
    setIsValidating(true);
    setPromoCodeError("");
    setPromoCodeSuccess("");
    try {
      const res = await validatePromoCode(promoCode.trim());
      if (res.valid) {
        setDiscountPercentage(res.discount_percentage);
        setPromoCodeSuccess(t("promoApplied", { discount: res.discount_percentage }));
      }
    } catch (err: any) {
      let msg = err.message || t("invalidPromoCode");
      if (msg === "Promo code is invalid or expired.") msg = t("invalidOrExpiredPromo");
      if (msg === "Too many attempts, try again later.") msg = t("tooManyAttempts");
      if (msg.startsWith("You are already a Premium user")) msg = t("alreadyPremium");
      
      setPromoCodeError(msg);
      setDiscountPercentage(null);
    } finally {
      setIsValidating(false);
    }
  };

  const isFree = discountPercentage === 100;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-[#11171E] rounded-2xl max-w-sm sm:max-w-md w-full p-6 sm:p-8 relative border border-sky/20 dark:border-white/10 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-sitomo/60 dark:bg-white/10 flex items-center justify-center text-blue-ink dark:text-white hover:bg-sitomo dark:hover:bg-white/20 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h2 className="text-2xl font-display font-extrabold text-blue-ink dark:text-white mb-2">
          {t("choosePaymentMethod")}
        </h2>
        <p className="text-gray-body dark:text-gray-400 font-medium mb-8">
          {t("selectHowToComplete")}
        </p>

        <div className="w-full mb-6 text-left">
          <label className="block text-sm font-bold text-blue-ink dark:text-white mb-2">{t("havePromoCode")}</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={promoCode}
              onChange={(e) => {
                setPromoCode(e.target.value);
                setPromoCodeError("");
                setPromoCodeSuccess("");
                setDiscountPercentage(null);
              }}
              placeholder={t("enterCodePlaceholder")}
              className="flex-1 px-4 py-2 rounded-lg border border-sky/30 dark:border-white/10 bg-white dark:bg-black/20 text-blue-ink dark:text-white focus:outline-none focus:border-sky-deep dark:focus:border-sky-bright"
            />
            <button
              type="button"
              onClick={handleValidatePromo}
              disabled={isValidating || !promoCode.trim()}
              className="px-4 py-2 bg-sky-deep text-white font-bold rounded-lg hover:bg-sky-deep/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isValidating ? "..." : t("applyPromo")}
            </button>
          </div>
          {promoCodeError && <p className="text-red-500 text-xs font-medium mt-2">{promoCodeError}</p>}
          {promoCodeSuccess && <p className="text-emerald-500 text-xs font-medium mt-2">{promoCodeSuccess}</p>}
        </div>

        <div className="flex flex-col gap-3 w-full">
          {isFree ? (
            <button
              onClick={() => onApplyFreePromo(promoCode.trim())}
              className="w-full flex items-center p-4 rounded-xl border border-emerald-500/30 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-900/10 hover:border-emerald-500 transition-all text-left group"
            >
              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mr-4 group-hover:scale-110 transition-transform">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="font-extrabold text-blue-ink dark:text-white text-sm">{t("claimFreePremium")}</p>
                <p className="text-xs text-gray-body dark:text-gray-400 mt-0.5">{t("freePremiumDesc")}</p>
              </div>
            </button>
          ) : (
            <>
              <button
                onClick={() => onSelectAba(promoCode.trim() || undefined)}
                className="w-full flex items-center p-4 rounded-xl border border-sky/30 dark:border-white/10 hover:border-sky-deep dark:hover:border-sky-bright hover:bg-sky/5 dark:hover:bg-white/5 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mr-4 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-extrabold text-blue-ink dark:text-white text-sm">{t("autopaymentTest")}</p>
                  <p className="text-xs text-gray-body dark:text-gray-400 mt-0.5">{t("autopaymentDesc")}</p>
                </div>
              </button>

              <button
                onClick={() => onSelectManual(promoCode.trim() || undefined, discountPercentage || 0)}
                className="w-full flex items-center p-4 rounded-xl border border-sky/30 dark:border-white/10 hover:border-sky-deep dark:hover:border-sky-bright hover:bg-sky/5 dark:hover:bg-white/5 transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-full bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center text-sky-deep dark:text-sky-bright mr-4 group-hover:scale-110 transition-transform">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-extrabold text-blue-ink dark:text-white text-sm">{t("payWithOurTeam")}</p>
                  <p className="text-xs text-gray-body dark:text-gray-400 mt-0.5">{t("payWithOurTeamDesc")}</p>
                </div>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
