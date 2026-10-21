"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/src/i18n";
import { useTranslations } from "next-intl";
import { exchangeGoogleHandover, AuthError } from "@/app/lib/auth";
import { ArrowLeft } from "lucide-react";

/**
 * Where a Google sign-in lands.
 *
 * The API sends the browser here with a one-time token, because the session
 * cookie has to be written on this site's own domain — see
 * `exchangeGoogleHandover`. The token is swapped for a session, and the
 * person is sent on their way.
 */
function GoogleCallback() {
  const t = useTranslations("auth.googleCallback");
  const tCommon = useTranslations("common");
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const errorParam = searchParams.get("error") ?? "";

  const [error, setError] = useState(
    errorParam ? t("failed") : token ? "" : t("noToken")
  );
  const [exchanging, setExchanging] = useState(Boolean(token));
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    // Nothing to exchange — the error is already on screen.
    if (!token) return;

    exchangeGoogleHandover(token)
      .then(() => {
        // A full reload, so AuthContext picks up the new session cookie.
        window.location.href = "/";
      })
      .catch((err) => {
        if (err instanceof AuthError && err.status === 0) {
          setError(t("serverUnreachable"));
        } else {
          setError(err instanceof Error ? err.message : t("failed"));
        }
        setExchanging(false);
      });
  }, [token, t]);

  return (
    <div className="relative min-h-screen bg-powder flex items-center justify-center px-4 py-12 overflow-hidden">
      <Link
        href="/"
        className="absolute top-6 left-6 inline-flex items-center gap-2 text-sm font-semibold text-gray-soft hover:text-blue-ink transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {tCommon("backToDomner")}
      </Link>

      <div className="relative w-full max-w-md text-center">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-4">
            <span className="flex items-center justify-center w-10 h-10 rounded-full bg-sky-deep text-white text-base font-bold font-display">
              D
            </span>
            <span className="font-display text-xl font-bold text-blue-ink">
              {tCommon("domner")}
            </span>
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-blue-ink tracking-tight">
            {exchanging ? t("signingIn") : t("title")}
          </h1>
          <p className="mt-2 text-sm text-gray-body font-medium">
            {exchanging ? t("subtitle") : t("failed")}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-sky/15 bg-white p-8">
            <div className="rounded-md bg-red-50 border border-red-200 px-5 py-3.5 text-sm font-semibold text-red-700">
              {error}
            </div>
            <Link
              href="/auth/signin"
              className="mt-6 inline-block w-full rounded-md bg-[#7AB3B7] py-3 text-sm font-bold text-white hover:bg-[#68A1A5] transition-colors"
            >
              {t("backToSignIn")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={null}>
      <GoogleCallback />
    </Suspense>
  );
}
