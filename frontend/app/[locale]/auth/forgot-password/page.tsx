"use client";

import { Suspense, useState, FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/src/i18n";
import { useTranslations } from "next-intl";
import { forgotPassword, AuthError } from "@/app/lib/auth";
import { Button } from "@/app/components/ui";
import { Mail, ArrowLeft, Send } from "lucide-react";

/**
 * Step 1 of the set/reset password flow.
 *
 * The address is typed here, the API emails a six-digit code (and a magic
 * link), and the user continues on the reset page. The API answers the same
 * way for every address, so this page never says whether an account exists.
 */
function ForgotPasswordForm() {
  const t = useTranslations("auth.forgotPassword");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") ?? "";

  const [email, setEmail] = useState(emailParam);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      if (err instanceof AuthError && err.status === 0) {
        setError(t("serverUnreachable"));
      } else if (err instanceof AuthError && err.status === 429) {
        setError(t("tooManyAttempts"));
      } else {
        setError(err instanceof Error ? err.message : t("error"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-powder flex items-center justify-center px-4 py-12 overflow-hidden">
      <Link
        href="/"
        className="absolute top-6 left-6 inline-flex items-center gap-2 text-sm font-semibold text-gray-soft hover:text-blue-ink transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {tCommon("backToDomner")}
      </Link>

      <div className="relative w-full max-w-md">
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
            {sent ? t("sentTitle") : t("title")}
          </h1>
          <p className="mt-2 text-sm text-gray-body font-medium">
            {sent ? t("sentDesc", { email: email.trim() }) : t("subtitle")}
          </p>
        </div>

        <div className="rounded-lg border border-sky/15 bg-white p-8">
          {error && (
            <div
              className="mb-6 rounded-md bg-red-50 border border-red-200 px-5 py-3.5 text-sm font-semibold text-red-700"
              role="alert"
            >
              {error}
            </div>
          )}

          {sent ? (
            <>
              <Button
                type="button"
                fullWidth
                onClick={() =>
                  router.push(`/auth/reset-password?email=${encodeURIComponent(email.trim())}`)
                }
              >
                <Send className="w-4 h-4" />
                {t("continue")}
              </Button>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-4 w-full text-xs font-bold text-sky-deep hover:text-blue-ink transition-colors cursor-pointer"
              >
                {t("resend")}
              </button>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-bold text-blue-ink mb-1.5"
                >
                  {t("emailAddress")}
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-faint" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t("emailPlaceholder")}
                    className="w-full rounded-md border border-sky/20 bg-powder py-3 pl-11 pr-4 text-sm text-blue-ink placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out"
                  />
                </div>
              </div>

              <Button type="submit" loading={submitting} fullWidth>
                {submitting ? t("sending") : t("sendCode")}
              </Button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-gray-body font-medium">
          {t("remembered")}{" "}
          <Link
            href="/auth/signin"
            className="font-bold text-sky-deep hover:text-blue-ink transition-colors"
          >
            {t("backToSignIn")}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
