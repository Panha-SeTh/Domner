export type BillingDuration = "1m" | "3m" | "6m";

export interface PricingPlan {
  id: string;
  name: string;
  price: string;
  period?: string;
  badge?: string;
  savingsBadge?: string;
  metricText?: string;
  description: string;
  features: string[];
  ctaLabel: string;
  ctaHref?: string;
  ctaAction?: "contact" | "link";
  isRecommended?: boolean;
  isCustom?: boolean;
}

export interface PremiumDurationOption {
  duration: BillingDuration;
  label: string;
  price: string;
  periodLabel: string;
  monthlyEquivalent: string;
  savingsBadge?: string;
  isPopular?: boolean;
}

export const PREMIUM_DURATION_OPTIONS: Record<BillingDuration, PremiumDurationOption> = {
  "1m": {
    duration: "1m",
    label: "1 Month",
    price: "$2.99",
    periodLabel: "/month",
    monthlyEquivalent: "$2.99/mo",
  },
  "3m": {
    duration: "3m",
    label: "3 Months",
    price: "$7.99",
    periodLabel: "/3 months",
    monthlyEquivalent: "$2.66/mo",
    savingsBadge: "Save 11%",
    isPopular: true,
  },
  "6m": {
    duration: "6m",
    label: "6 Months",
    price: "$13.99",
    periodLabel: "/6 months",
    monthlyEquivalent: "$2.33/mo",
    savingsBadge: "Save 22% — Best Value",
  },
};

export interface PricingFAQ {
  question: string;
  answer: string;
}

export const PRICING_FAQS: PricingFAQ[] = [
  {
    question: "Can I switch between 1 Month, 3 Months, and 6 Months?",
    answer:
      "Yes! You can upgrade or switch your subscription duration at any time. Multi-month plans (3 Months and 6 Months) offer substantial savings compared to the standard 1-month rate.",
  },
  {
    question: "What is included in the Freemium plan?",
    answer:
      "Freemium gives you unlimited free access to all core platform features including exploring Majors & Careers, Universities, Scholarships, and Opportunity listings.",
  },
  {
    question: "How does the Partnership plan work for organizations and mentors?",
    answer:
      "For organizations ($25+ up depending on season), we promote workshops, competitions, and programs to 50,000+ students. For mentors ($3.50/month), we feature your profile and connect you with students seeking 1-on-1 guidance.",
  },
  {
    question: "What payment methods are supported in Cambodia?",
    answer:
      "We support instant payments via KHQR / Bakong (ABA, Wing, ACLEDA, etc.) as well as international credit/debit cards.",
  },
];
