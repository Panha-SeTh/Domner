"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "@/src/i18n";
import { useLenis } from "@/app/context/LenisContext";

export default function PremiumWelcomeModal() {
  const { user, loading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const lenis = useLenis();
  const router = useRouter();

  useEffect(() => {
    // Only run on client side and when user is loaded
    if (loading || !user) return;

    const hasSeenWelcome = localStorage.getItem("premium_welcome_seen");
    const hasPremium = user.premium_until != null;

    if (hasPremium && !hasSeenWelcome) {
      setIsOpen(true);
      localStorage.setItem("premium_welcome_seen", "true");
    }
  }, [user, loading]);

  useEffect(() => {
    if (isOpen) lenis?.stop();
    else lenis?.start();
    return () => lenis?.start();
  }, [isOpen, lenis]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain animate-in fade-in duration-200"
      onClick={() => setIsOpen(false)}
    >
      <div
        data-lenis-prevent
        className="bg-white dark:bg-[#11171E] rounded-2xl max-w-sm sm:max-w-md w-full p-8 relative border border-sky/20 dark:border-white/10 shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col items-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-2xl font-extrabold text-blue-ink dark:text-white mb-3">
          Congratulations!
        </h3>
        <p className="text-sm text-gray-body dark:text-gray-300 font-medium mb-8 leading-relaxed">
          Your account has been upgraded. You now have <strong>Free Premium</strong> access.
        </p>

        <button
          onClick={() => setIsOpen(false)}
          className="w-full py-3.5 px-5 rounded-md text-sm font-extrabold bg-sky-deep hover:bg-sky-dark text-white shadow-sm transition-all text-center flex items-center justify-center cursor-pointer"
        >
          Get Started
        </button>
      </div>
    </div>
  );
}
