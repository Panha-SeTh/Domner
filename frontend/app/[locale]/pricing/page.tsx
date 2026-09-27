"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/src/i18n";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/context/AuthContext";
import Footer from "@/app/components/Footer";
import ContactModal from "@/app/components/ContactModal";
import PaymentOptionsModal from "@/app/components/PaymentOptionsModal";
import AbaQrModal from "@/app/components/AbaQrModal";
import ManualPaymentModal from "@/app/components/ManualPaymentModal";
import PromoSuccessModal from "@/app/components/PromoSuccessModal";
import { generateAbaQr, applyPromoCode, type GenerateAbaQrResponse } from "@/app/lib/api";
import {
  PREMIUM_DURATION_OPTIONS,
  type BillingDuration,
} from "@/app/data/pricing";
import {
  Handshake,
  Users,
  Check,
  X,
  CheckCircle2,
  ChevronDown,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  HelpCircle,
  Loader2,
} from "lucide-react";

export default function PricingPage() {
  const locale = useLocale();
  const isKm = locale === "km";
  const t = useTranslations("pricingData");

  const [duration, setDuration] = useState<BillingDuration>("3m");
  const [contactOpen, setContactOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [optionsModalOpen, setOptionsModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [promoSuccessModalOpen, setPromoSuccessModalOpen] = useState(false);
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | undefined>();
  const [appliedPromoDiscount, setAppliedPromoDiscount] = useState<number>(0);

  const [qrData, setQrData] = useState<GenerateAbaQrResponse["data"] | null>(null);
  const [tranId, setTranId] = useState<string | null>(null);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);

  const { user } = useAuth();
  const router = useRouter();

  const activeOption = PREMIUM_DURATION_OPTIONS[duration];

  const handleUpgradeClick = async () => {
    if (!user) {
      router.push(`/auth/signin?plan=premium&duration=${duration}`);
      return;
    }
    setOptionsModalOpen(true);
  };

  const handleSelectAba = async (promoCode?: string) => {
    setOptionsModalOpen(false);
    try {
      setIsGeneratingQr(true);
      const amount = Number(activeOption.price.replace('$', ''));
      const res = await generateAbaQr({ 
        amount, 
        items: [{ name: `Premium Subscription (${activeOption.periodLabel})`, quantity: 1, price: amount }],
        promoCode
      });
      
      if (res.success && res.data) {
        setQrData(res.data);
        setTranId(res.tran_id);
        setQrModalOpen(true);
      }
    } catch (err) {
      console.error("Failed to generate QR:", err);
      alert("Failed to generate payment QR. Please try again.");
    } finally {
      setIsGeneratingQr(false);
    }
  };

  const handleSelectManual = (promoCode?: string, discountPercentage?: number) => {
    setAppliedPromoCode(promoCode);
    setAppliedPromoDiscount(discountPercentage || 0);
    setOptionsModalOpen(false);
    setManualModalOpen(true);
  };

  const handleApplyFreePromo = async (promoCode: string) => {
    try {
      const res = await applyPromoCode(promoCode);
      if (res.success) {
        setOptionsModalOpen(false);
        setPromoSuccessModalOpen(true);
      }
    } catch (err: any) {
      console.error("Failed to apply promo code:", err);
      alert(err.message || "Failed to apply promo code. Please try again.");
    }
  };

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  return (
    <div className="min-h-screen bg-powder text-blue-ink flex flex-col selection:bg-sky/30">
      {/* ── Main Container ── */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20 flex flex-col items-center">
        {/* ── Header Badge & Title ── */}
        <div className="text-center max-w-3xl mx-auto flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-sitomo border border-sky/30 text-sky-deep dark:bg-sky/15 dark:text-sky-bright mb-4">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isKm ? "តម្លៃច្បាស់លាស់ និងសមរម្យ" : "Simple, Transparent Pricing"}</span>
          </div>

          <h1 className="font-display font-extrabold text-3xl sm:text-4xl md:text-5xl lg:text-[50px] text-blue-ink dark:text-white tracking-tight leading-tight">
            {isKm ? "ជ្រើសរើសគម្រោងដែលស័ក្តិសមនឹងអ្នក" : "Choose the Plan Right for You"}
          </h1>

          <p className="mt-4 font-body text-base sm:text-lg text-gray-body dark:text-gray-300 leading-relaxed max-w-2xl">
            {isKm
              ? "ចាប់ផ្តើមដោយមិនគិតថ្លៃ ឬបង្កើនសមត្ថភាពជាមួយគម្រោង Premium និងភាពជាដៃគូ។ គ្មានកិច្ចសន្យាចងភ្ជាប់។"
              : "Start with Freemium or level up your future with Premium workshops, mock tests, and institutional partnerships."}
          </p>

          {/* ── Duration Switcher: 1 Month, 3 Months, 6 Months ── */}
          <div className="mt-8 inline-flex items-center p-1.5 rounded-lg bg-white dark:bg-panel border border-sky/25 dark:border-white/10 shadow-sm">
            <button
              type="button"
              onClick={() => setDuration("1m")}
              className={`px-4 sm:px-6 py-2 rounded-md text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                duration === "1m"
                  ? "bg-sky-deep text-white shadow-sm"
                  : "text-gray-body dark:text-gray-300 hover:text-blue-ink dark:hover:text-white"
              }`}
            >
              {t("month1")}
            </button>

            <button
              type="button"
              onClick={() => setDuration("3m")}
              className={`px-4 sm:px-6 py-2 rounded-md text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                duration === "3m"
                  ? "bg-sky-deep text-white shadow-sm"
                  : "text-gray-body dark:text-gray-300 hover:text-blue-ink dark:hover:text-white"
              }`}
            >
              <span>{t("month3")}</span>
              <span
                className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                  duration === "3m"
                    ? "bg-white text-sky-deep"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                }`}
              >
                {t("save11")}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDuration("6m")}
              className={`px-4 sm:px-6 py-2 rounded-md text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer flex items-center gap-1.5 ${
                duration === "6m"
                  ? "bg-sky-deep text-white shadow-sm"
                  : "text-gray-body dark:text-gray-300 hover:text-blue-ink dark:hover:text-white"
              }`}
            >
              <span>{t("month6")}</span>
              <span
                className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                  duration === "6m"
                    ? "bg-white text-sky-deep"
                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                }`}
              >
                {t("save22")}
              </span>
            </button>
          </div>

          {/* ── Trust Badges ── */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs text-gray-soft dark:text-gray-400 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-bright" />
              {isKm ? "គ្មានកិច្ចសន្យាចងភ្ជាប់" : "No hidden fees"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-bright" />
              {isKm ? "លុបចោលបានគ្រប់ពេល" : "Cancel or switch anytime"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-sky-bright" />
              {isKm ? "គាំទ្រការទូទាត់ KHQR / Bakong" : "KHQR / Bakong & Card payments"}
            </span>
          </div>
        </div>

        {/* ── 3-Tier Pricing Cards (Freemium, Premium, Partnership) ── */}
        <section
          className="mt-12 sm:mt-16 w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch"
          aria-label="Pricing tiers"
        >
          {/* ═════════ CARD 1: FREEMIUM ═════════ */}
          <div className="flex flex-col h-full rounded-2xl p-6 sm:p-8 bg-panel border border-sky/25 dark:border-white/10 shadow-sm hover:shadow-md transition-all duration-200">
            {/* Title */}
            <div className="min-h-[36px]">
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-sky-deep dark:text-sky-bright tracking-tight">
                {t("freemium")}
              </h2>
            </div>

            {/* Price section */}
            <div className="mt-5 flex items-baseline gap-1.5">
              <span className="font-display font-extrabold text-3xl sm:text-4xl text-sky-deep dark:text-sky-bright leading-none">
                $0
              </span>
              <span className="text-sm font-semibold text-gray-soft dark:text-gray-400">
                {t("perMonth")}
              </span>
            </div>
            <p className="mt-1 text-xs text-gray-body dark:text-gray-300 font-medium">
              {t("freeAccess")}
            </p>

            {/* Divider */}
            <hr className="my-6 border-t-2 border-sky/20 dark:border-white/10" />

            {/* Clean Feature List */}
            <ul className="space-y-3.5 flex-1">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.majors")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.universities")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.scholarships")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.opportunities")}
                </span>
              </li>

              {/* Locked / Not included in Freemium */}
              <li className="flex items-start gap-2.5 opacity-40">
                <X className="w-4 h-4 text-gray-400 dark:text-gray-500 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] text-gray-400 dark:text-gray-500 line-through leading-relaxed">
                  {t("features.workshops")}
                </span>
              </li>
              <li className="flex items-start gap-2.5 opacity-40">
                <X className="w-4 h-4 text-gray-400 dark:text-gray-500 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] text-gray-400 dark:text-gray-500 line-through leading-relaxed">
                  {t("features.mockTests")}
                </span>
              </li>
            </ul>

            {/* Bottom Button */}
            <div className="mt-8 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    router.push("/auth/signin");
                  }
                }}
                className="w-full py-3 px-5 rounded-md text-sm font-bold border border-sky/30 dark:border-white/15 bg-white hover:bg-sitomo text-blue-ink dark:bg-white/5 dark:hover:bg-white/10 dark:text-white transition-all duration-150 text-center flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <span>{t("getStartedFree")}</span>
              </button>
            </div>
          </div>

          {/* ═════════ CARD 2: PREMIUM (RECOMMENDED / FEATURED) ═════════ */}
          <div className="flex flex-col h-full rounded-2xl p-6 sm:p-8 bg-panel border-2 border-sky-deep/40 dark:border-sky-bright/40 shadow-md relative overflow-hidden transition-all duration-200 lg:-translate-y-1">
            {/* Top Recommended Tag */}
            <div className="flex items-center justify-between gap-2 min-h-[36px]">
              <div>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-sky-deep dark:text-sky-bright tracking-tight">
                  {t("premium")}
                </h2>
                <p className="text-xs font-semibold text-gray-soft dark:text-gray-400">
                  {t("subscriptionPlan")}
                </p>
              </div>

              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-[#7AB3B7] text-white shadow-xs whitespace-nowrap">
                {t("recommended")}
              </span>
            </div>

            {/* Clean Dynamic Price Display */}
            <div className="mt-5 flex items-baseline gap-2 flex-wrap">
              <span className="font-display font-extrabold text-3xl sm:text-4xl text-sky-deep dark:text-sky-bright leading-none">
                {activeOption.price}
              </span>
              <span className="text-sm font-semibold text-gray-soft dark:text-gray-400">
                {duration === "1m" ? t("perMonth") : duration === "3m" ? t("per3Months") : t("per6Months")}
              </span>
              {duration !== "1m" && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  {duration === "3m" ? t("save11") : t("save22")}
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-gray-body dark:text-gray-300 font-medium">
              {duration === "1m"
                ? t("billedMonthly")
                : t("billedMulti", {
                    price: activeOption.price,
                    period: duration === "3m" ? t("month3").toLowerCase() : t("month6").toLowerCase(),
                    monthly: duration === "3m" ? t("moEquivalent3") : t("moEquivalent6"),
                  })}
            </p>

            {/* Divider */}
            <hr className="my-6 border-t-2 border-sky/20 dark:border-white/10" />

            {/* Clean Feature List: All Freemium features + Premium perks */}
            <ul className="space-y-3.5 flex-1">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.majors")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.universities")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.scholarships")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-medium text-gray-body dark:text-gray-200 leading-relaxed">
                  {t("features.opportunities")}
                </span>
              </li>

              {/* Premium Exclusive Features in bold */}
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-bold text-blue-ink dark:text-white leading-relaxed">
                  {t("features.workshopsDetail")}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-sky-bright shrink-0 mt-0.5" />
                <span className="text-xs sm:text-[13px] font-bold text-blue-ink dark:text-white leading-relaxed">
                  {t("features.mockTests")}
                </span>
              </li>
            </ul>

            {/* Bottom Button */}
            <div className="mt-8 pt-2">
              <button
                type="button"
                onClick={handleUpgradeClick}
                disabled={isGeneratingQr}
                className="w-full py-3 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm hover:shadow-md transition-all duration-150 text-center flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isGeneratingQr ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t("processing")}</span>
                  </>
                ) : (
                  <>
                    <span>{t("upgradeToPremium")} {activeOption.price}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* ═════════ CARD 3: PARTNERSHIP ═════════ */}
          <div className="flex flex-col h-full rounded-2xl p-6 sm:p-8 bg-panel border border-sky/25 dark:border-white/10 shadow-sm hover:shadow-md transition-all duration-200">
            {/* Title */}
            <div className="min-h-[36px]">
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-sky-deep dark:text-sky-bright tracking-tight">
                {t("partnership")}
              </h2>
            </div>

            {/* Top Sub-section: Organization */}
            <div className="mt-5 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-lg bg-sitomo dark:bg-sitomo/30 border border-sky/20 flex items-center justify-center text-sky-deep dark:text-sky-bright mb-2">
                <Handshake className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-display font-extrabold text-lg text-blue-ink dark:text-white">
                {t("organization")}
              </h3>
              <p className="text-xs font-semibold text-gray-body dark:text-gray-300 mt-0.5">
                {t("orgPrice")}
              </p>
            </div>

            {/* Divider */}
            <hr className="my-5 border-t border-sky/15 dark:border-white/10" />

            {/* Bottom Sub-section: Mentor Portfolio */}
            <div className="flex flex-col items-center text-center flex-1">
              <div className="w-12 h-12 rounded-lg bg-sitomo dark:bg-sitomo/30 border border-sky/20 flex items-center justify-center text-sky-deep dark:text-sky-bright mb-2">
                <Users className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-display font-extrabold text-lg text-blue-ink dark:text-white">
                {t("mentorPortfolio")}
              </h3>
              <p className="text-xs font-semibold text-gray-body dark:text-gray-300 mt-0.5">
                {t("mentorPrice")}
              </p>
            </div>

            {/* Bottom Button */}
            <div className="mt-8 pt-2">
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="w-full py-3 px-5 rounded-md text-sm font-bold border border-sky/30 dark:border-white/15 bg-white hover:bg-sitomo text-blue-ink dark:bg-white/5 dark:hover:bg-white/10 dark:text-white transition-all duration-150 text-center flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <span>{t("partnerWithUs")}</span>
              </button>
            </div>
          </div>
        </section>

        {/* ── Enterprise / Custom Help Banner ── */}
        <section className="mt-16 sm:mt-20 w-full max-w-6xl rounded-2xl bg-panel border border-sky/20 dark:border-white/10 p-6 sm:p-8 md:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="space-y-2 text-center md:text-left max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-deep dark:text-sky-bright">
              <ShieldCheck className="w-4 h-4" />
              <span>{isKm ? "ដំណោះស្រាយសម្រាប់ស្ថាប័នធំៗ" : "Universities & Youth Programs"}</span>
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-blue-ink dark:text-white">
              {isKm
                ? "ចង់សហការផ្សព្វផ្សាយកម្មវិធី ឬសាកលវិទ្យាល័យរបស់អ្នក?"
                : "Looking to feature your institution or sponsor student opportunities?"}
            </h2>
            <p className="text-xs sm:text-sm text-gray-body dark:text-gray-300 leading-relaxed">
              {isKm
                ? "យើងផ្តល់ការគាំទ្រពិសេសសម្រាប់សាកលវិទ្យាល័យ កម្មវិធីអាហារូបករណ៍ និងព្រឹត្តិការណ៍យុវជនទូទាំងប្រទេសកម្ពុជា។"
                : "We partner with universities, ministries, and youth initiatives to reach active students across Cambodia with verified information."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="shrink-0 px-6 py-3 rounded-md bg-sky-deep hover:bg-sky-dark text-white font-extrabold text-sm transition-all duration-150 shadow-sm hover:shadow-md active:scale-98 cursor-pointer"
          >
            {isKm ? "ទាក់ទងមកកាន់យើង" : "Contact Partnership Team"}
          </button>
        </section>

        {/* ── FAQ Section ── */}
        <section className="mt-16 sm:mt-20 w-full max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-deep dark:text-sky-bright mb-2">
              <HelpCircle className="w-4 h-4" />
              <span>FAQ</span>
            </div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-blue-ink dark:text-white">
              {isKm ? "សំណួរដែលសួរញឹកញាប់" : "Frequently Asked Questions"}
            </h2>
          </div>

          <div className="space-y-3">
            {[1, 2, 3, 4].map((faqNum, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={index}
                  className="rounded-2xl bg-panel border border-sky/15 dark:border-white/10 overflow-hidden transition-all duration-150"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(index)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-display font-bold text-sm sm:text-base text-blue-ink dark:text-white cursor-pointer hover:bg-sitomo/30 dark:hover:bg-white/5 transition-colors"
                    aria-expanded={isOpen}
                  >
                    <span>{t(`faq${faqNum}q`)}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-sky-deep shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 text-xs sm:text-sm text-gray-body dark:text-gray-300 leading-relaxed border-t border-sky/10 dark:border-white/5">
                      {t(`faq${faqNum}a`)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <Footer />

      {/* ── Contact Modal ── */}
      <ContactModal
        isOpen={contactOpen}
        onClose={() => setContactOpen(false)}
        initialMode="promote"
      />

      {/* ── Payment Options Modal ── */}
      <PaymentOptionsModal
        isOpen={optionsModalOpen}
        onClose={() => setOptionsModalOpen(false)}
        onSelectAba={handleSelectAba}
        onSelectManual={handleSelectManual}
        onApplyFreePromo={handleApplyFreePromo}
      />

      {/* ── Manual Payment Modal ── */}
      <ManualPaymentModal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        amount={Number(activeOption.price.replace('$', ''))}
        promoCode={appliedPromoCode}
        discountPercentage={appliedPromoDiscount}
      />

      {/* ── ABA QR Modal ── */}
      <AbaQrModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        qrData={qrData}
        tranId={tranId}
      />

      {/* ── Promo Success Modal ── */}
      <PromoSuccessModal
        isOpen={promoSuccessModalOpen}
        onClose={() => setPromoSuccessModalOpen(false)}
      />
    </div>
  );
}
