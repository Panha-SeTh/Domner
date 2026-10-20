"use client";

import { Suspense, useState, FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/src/i18n";
import { useTranslations } from "next-intl";
import { resetPassword, resetPasswordWithToken, AuthError } from "@/app/lib/auth";
import { Button } from "@/app/components/ui";
import { KeyRound, Lock, Eye, EyeOff, ArrowLeft, CheckCircle2 } from "lucide-react";

/**
 * Step 2 of the set/reset password flow.
 *
 * Reached either from the emailed magic link (`?token=…`) or from the
 * forgot-password page, where the user types the six-digit code that was
 * emailed. Either way the API sets the password and signs the user in, so
 * there is no second sign-in step afterwards.
 */
function ResetPasswordForm() {
  const t = useTranslations("auth.resetPassword");
  const tCommon = useTranslations("common");
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const emailParam = searchParams.get("email") ?? "";

  const [email, setEmail] = useState(emailParam);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      setError(t("passwordsDoNotMatch"));
      return;
    }
    if (password.length < 8) {
      setError(t("passwordTooShort"));
      return;
    }

    setSubmitting(true);
    try {
      if (token) {
        await resetPasswordWithToken(token, password);
      } else {
        if (!email || !code) {
          setError(t("emailAndCodeRequired"));
          return;
        }
        await resetPassword(email.trim(), code.trim(), password);
      }
      setDone(true);
      // The API signed us in; a full reload lets AuthContext pick up the session.
      setTimeout(() => {
        window.location.href = "/";
      }, 1200);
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
            {done ? t("successTitle") : t("title")}
          </h1>
          <p className="mt-2 text-sm text-gray-body font-medium">
            {done ? t("successDesc") : t("subtitle")}
          </p>
        </div>

        <div className="rounded-lg border border-sky/15 bg-white p-8">
          {done ? (
            <div
              className="rounded-md bg-emerald-50 border border-emerald-200 px-5 py-6 text-center"
              aria-live="polite"
            >
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
              <p className="text-base font-extrabold text-emerald-800">
                {t("successTitle")}
              </p>
              <p className="mt-1 text-sm font-medium text-emerald-700">
                {t("successDesc")}
              </p>
            </div>
          ) : (
            <>
              {error && (
                <div
                  className="mb-6 rounded-md bg-red-50 border border-red-200 px-5 py-3.5 text-sm font-semibold text-red-700"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {!token && (
                  <>
                    <div>
                      <label
                        htmlFor="email"
                        className="block text-sm font-bold text-blue-ink mb-1.5"
                      >
                        {t("emailAddress")}
                      </label>
                      <input
                        id="email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t("emailPlaceholder")}
                        className="w-full rounded-md border border-sky/20 bg-powder py-3 px-4 text-sm text-blue-ink placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="code"
                        className="block text-sm font-bold text-blue-ink mb-1.5"
                      >
                        {t("codeLabel")}
                      </label>
                      <div className="relative">
                        <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-faint" />
                        <input
                          id="code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          required
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          placeholder={t("codePlaceholder")}
                          className="w-full rounded-md border border-sky/20 bg-powder py-3 pl-11 pr-4 text-sm text-blue-ink placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-bold text-blue-ink mb-1.5"
                  >
                    {t("newPassword")}
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gray-faint" />
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("passwordPlaceholder")}
                      className="w-full rounded-md border border-sky/20 bg-powder py-3 pl-11 pr-11 text-sm text-blue-ink placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-gray-faint hover:text-gray-soft transition-colors"
                      aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirm"
                    className="block text-sm font-bold text-blue-ink mb-1.5"
                  >
                    {t("confirmPassword")}
                  </label>
                  <input
                    id="confirm"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder={t("confirmPlaceholder")}
                    className="w-full rounded-md border border-sky/20 bg-powder py-3 px-4 text-sm text-blue-ink placeholder:text-gray-faint font-medium focus:outline-none focus:ring-2 focus:ring-sky focus:border-transparent transition-colors duration-150 ease-out"
                  />
                </div>

                <Button type="submit" loading={submitting} fullWidth>
                  {submitting ? t("saving") : t("save")}
                </Button>
              </form>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-gray-body font-medium">
          {t("backTo")}{" "}
          <Link
            href="/auth/signin"
            className="font-bold text-sky-deep hover:text-blue-ink transition-colors"
          >
            {t("signIn")}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
