"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/components/LanguageProvider";
import { IconAlert, IconArrowRight, IconCheck } from "@/components/Icons";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

type AuthMode = "signin" | "signup" | "forgot" | "recovery";

function GoogleIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function isRecoveryUrl(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.location.hash.includes("type=recovery") ||
    window.location.search.includes("type=recovery") ||
    window.location.hash.includes("type=invite") ||
    window.location.search.includes("invite=1")
  );
}

function isInviteUrl(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.location.hash.includes("type=invite") ||
    window.location.search.includes("invite=1")
  );
}

function isConfirmedUrl(): boolean {
  if (typeof window === "undefined") return false;
  const search = window.location.search;
  const hash = window.location.hash;
  if (isRecoveryUrl()) return false;
  return (
    search.includes("confirmed=1") ||
    search.includes("type=signup") ||
    hash.includes("type=signup") ||
    hash.includes("access_token=")
  );
}

export function LoginView() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [libraryName, setLibraryName] = useState("");
  const [invitedLibraryName, setInvitedLibraryName] = useState<string | null>(
    null
  );
  const [isInvitedStaffEmail, setIsInvitedStaffEmail] = useState(false);
  const [checkingInvite, setCheckingInvite] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const confirmedDetected = isConfirmedUrl();
    const inviteDetected = isInviteUrl();
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const paramEmail = params.get("email")?.trim();
      const paramLibrary = params.get("library")?.trim();
      if (paramEmail) {
        setEmail(paramEmail);
      }
      if (inviteDetected) {
        if (paramLibrary) setInvitedLibraryName(paramLibrary);
        setIsInvitedStaffEmail(true);
      }
      if (params.get("mode") === "signup" && !isRecoveryUrl()) {
        setMode("signup");
      }
      if (confirmedDetected) {
        setMode("signin");
        setInfo("infoEmailConfirmed");
      }
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setCheckingSession(false);
      return;
    }

    const recoveryDetected = isRecoveryUrl();
    if (recoveryDetected) {
      setMode("recovery");
      if (inviteDetected) {
        setInfo("infoStaffInvite");
      }
      setCheckingSession(false);
    }

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("recovery");
        setError(null);
        setInfo(isInviteUrl() ? "infoStaffInvite" : "infoRecoveryVerified");
        setCheckingSession(false);
      }
    });

    if (!recoveryDetected) {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (confirmedDetected && data.session) {
            // Sign out auto-created session from email link? No, keep user logged in?
            // Redirect cleanly to /app or stay on /login with success message.
            setCheckingSession(false);
            if (typeof window !== "undefined" && window.location.hash) {
              window.history.replaceState(null, "", "/login?confirmed=1");
            }
          } else if (data.session && !isRecoveryUrl()) {
            router.replace("/app");
          } else {
            if (confirmedDetected && typeof window !== "undefined" && window.location.hash) {
              window.history.replaceState(null, "", "/login?confirmed=1");
            }
            setCheckingSession(false);
          }
        })
        .catch(() => {
          setCheckingSession(false);
        });
    }

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, [router]);

  const resolvedInfo =
    info === "infoRecoveryVerified"
      ? t.auth.infoRecoveryVerified
      : info === "infoEmailConfirmed"
      ? t.auth.infoEmailConfirmed
      : info === "infoStaffInvite"
      ? lang === "hinglish"
        ? `Aapko ${invitedLibraryName || "library"} me SeatSetu par staff banaya gaya hai. Apna password set karein aur login karein.`
        : `You have been invited as staff for ${invitedLibraryName || "this library"} on SeatSetu. Set your password to continue.`
      : info;

  async function checkEmailInvite(rawEmail: string) {
    const clean = rawEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setIsInvitedStaffEmail(false);
      return;
    }
    setCheckingInvite(true);
    try {
      const res = await fetch("/api/staff/check-invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { invited?: boolean };
      setIsInvitedStaffEmail(Boolean(data.invited));
    } catch {
      // ignore network error; user can still toggle or proceed
    } finally {
      setCheckingInvite(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    setInfo(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError(t.auth.errSupabaseMissing);
      return;
    }

    setGoogleLoading(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/app`,
        },
      });
      if (oauthErr) {
        setError(t.auth.googleSetupError);
        setGoogleLoading(false);
      }
    } catch {
      setError(t.auth.googleSetupError);
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError(t.auth.errSupabaseMissing);
      return;
    }

    if (mode === "recovery") {
      if (password.length < 8) {
        setError(
          lang === "hinglish"
            ? "Password kam se kam 8 characters ka hona chahiye."
            : "Password must be at least 8 characters."
        );
        return;
      }
      if (password !== confirmPassword) {
        setError(t.auth.errPasswordMismatch);
        return;
      }
      setLoading(true);
      try {
        const { error: updateErr } = await supabase.auth.updateUser({
          password,
        });
        if (updateErr) throw updateErr;
        router.replace("/app");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t.auth.errGenericUpdate
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError(t.auth.errEmailInvalid);
      return;
    }

    if (mode === "forgot") {
      setLoading(true);
      try {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          {
            redirectTo: `${window.location.origin}/login`,
          }
        );
        if (resetErr) throw resetErr;
        setInfo(t.auth.infoResetSent);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.auth.errGenericReset);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === "signup") {
      const cleanName = fullName.trim();
      const cleanLibrary = libraryName.trim();
      if (cleanName.length < 2) {
        setError(
          lang === "hinglish"
            ? "Kripya apna poora naam likhein."
            : "Please enter your full name."
        );
        return;
      }
      if (!isInvitedStaffEmail && cleanLibrary.length < 2) {
        setError(
          lang === "hinglish"
            ? "Kripya apni library ka naam likhein."
            : "Please enter your library name."
        );
        return;
      }
      if (password.length < 8) {
        setError(
          lang === "hinglish"
            ? "Password kam se kam 8 characters ka hona chahiye."
            : "Password must be at least 8 characters."
        );
        return;
      }
      if (!acceptedTerms) {
        setError(
          lang === "hinglish"
            ? "Aage badhne ke liye Terms & Privacy accept karein."
            : "Please accept the Terms & Privacy Policy to continue."
        );
        return;
      }
    } else if (password.length < 6) {
      setError(t.auth.errPasswordShort);
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) throw signInErr;
        router.replace("/app");
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
            data: {
              full_name: fullName.trim(),
              ...(isInvitedStaffEmail || !libraryName.trim()
                ? {}
                : { library_name: libraryName.trim() }),
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          router.replace("/app");
        } else {
          setInfo(t.auth.infoSignUpVerify);
          setMode("signin");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.errGenericSignIn);
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#CCE3DF] border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-[#57534E]">
            {t.auth.checkingSession}
          </p>
        </div>
      </div>
    );
  }

  const heading =
    mode === "signin"
      ? t.auth.signInTitle
      : mode === "signup"
      ? t.auth.signUpTitle
      : mode === "forgot"
      ? t.auth.forgotTitle
      : t.auth.recoveryTitle;

  const subheading =
    mode === "signin"
      ? t.auth.signInSub
      : mode === "signup"
      ? t.auth.signUpSub
      : mode === "forgot"
      ? t.auth.forgotSub
      : t.auth.recoverySub;

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-6 text-[#1C1917] sm:py-12">
      <div className="mx-auto max-w-md">
        <div className="mb-8 flex items-center justify-between gap-3">
          <Link href="/">
            <Logo />
          </Link>
          <LanguageToggle compact />
        </div>

        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-6 shadow-[0_6px_24px_rgba(28,25,23,0.04)] sm:p-8">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917]">
            {heading}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
            {subheading}
          </p>

          {!configured ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-[#F3DFB6] bg-[#FEF6E4] p-4 text-sm text-[#78350F]">
                <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
                <div>
                  <p className="font-semibold">{t.auth.supabaseMissingTitle}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#92400E]">
                    {t.auth.supabaseMissingDesc}
                  </p>
                </div>
              </div>
              <Link
                href="/demo"
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                {t.auth.openDemo}
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/"
                className="flex min-h-[42px] w-full items-center justify-center rounded-xl border border-[#D6CFC2] px-4 text-sm font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
              >
                {t.auth.backHome}
              </Link>
            </div>
          ) : (
            <>
              {(mode === "signin" || mode === "signup") && (
                <>
                  <div className="mt-6 grid grid-cols-2 rounded-xl border border-[#E7E2D9] bg-[#F4EFE6] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signin");
                        setError(null);
                        setInfo(null);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
                        mode === "signin"
                          ? "bg-white text-[#1C1917] shadow-xs"
                          : "text-[#57534E] hover:text-[#1C1917]"
                      }`}
                    >
                      {t.auth.tabSignIn}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signup");
                        setError(null);
                        setInfo(null);
                      }}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition ${
                        mode === "signup"
                          ? "bg-white text-[#1C1917] shadow-xs"
                          : "text-[#57534E] hover:text-[#1C1917]"
                      }`}
                    >
                      {t.auth.tabSignUp}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={googleLoading || loading}
                    className="mt-5 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#D6CFC2] bg-white px-4 text-sm font-semibold text-[#1C1917] transition hover:bg-[#FAF7F2] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <GoogleIcon className="h-4 w-4 shrink-0" />
                    {googleLoading ? t.auth.googleLoading : t.auth.googleBtn}
                  </button>

                  <div className="relative my-5">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-[#E7E2D9]" />
                    </div>
                    <div className="relative flex justify-center text-[11px] font-medium uppercase tracking-wider">
                      <span className="bg-white px-3 text-[#57534E]">
                        {t.auth.dividerOr}
                      </span>
                    </div>
                  </div>
                </>
              )}

              <form
                onSubmit={handleSubmit}
                className={
                  mode === "signin" || mode === "signup"
                    ? "space-y-4"
                    : "mt-6 space-y-4"
                }
              >
                {mode === "signup" && (
                  <>
                    <div>
                      <label
                        htmlFor="signup-name"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        {lang === "hinglish" ? "Aapka naam" : "Your name"}
                      </label>
                      <input
                        id="signup-name"
                        type="text"
                        autoComplete="name"
                        required
                        minLength={2}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={
                          lang === "hinglish" ? "Jaise: Rajesh Sharma" : "e.g. Rajesh Sharma"
                        }
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm text-[#1C1917] outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                      />
                    </div>
                    {isInvitedStaffEmail ? (
                      <div className="flex items-start gap-2 rounded-xl border border-[#CCE3DF] bg-[#EEF6F4] p-3 text-xs text-[#115E59]">
                        <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          {lang === "hinglish"
                            ? "Ye email staff ke liye invited hai — library ka naam daalne ki zarurat nahi hai."
                            : "This email has a staff invite — no need to enter a library name."}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <label
                          htmlFor="signup-library"
                          className="block text-xs font-semibold text-[#44403C]"
                        >
                          {lang === "hinglish" ? "Library ka naam" : "Library name"}
                        </label>
                        <input
                          id="signup-library"
                          type="text"
                          autoComplete="organization"
                          required
                          minLength={2}
                          value={libraryName}
                          onChange={(e) => setLibraryName(e.target.value)}
                          placeholder={
                            lang === "hinglish"
                              ? "Jaise: Nalanda Study Library"
                              : "e.g. Nalanda Study Library"
                          }
                          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm text-[#1C1917] outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                        />
                        {checkingInvite && (
                          <p className="mt-1 text-[11px] text-[#78716C]">
                            {lang === "hinglish"
                              ? "Invite check ho raha hai..."
                              : "Checking invite..."}
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}

                {mode !== "recovery" && (
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-[#44403C]"
                    >
                      {t.auth.emailLabel}
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (mode === "signup" && isInvitedStaffEmail) {
                          setIsInvitedStaffEmail(false);
                        }
                      }}
                      onBlur={(e) => {
                        if (mode === "signup") {
                          void checkEmailInvite(e.target.value);
                        }
                      }}
                      placeholder={t.auth.emailPlaceholder}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm text-[#1C1917] outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>
                )}

                {mode !== "forgot" && (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-[#44403C]"
                      >
                        {mode === "recovery"
                          ? t.auth.newPasswordLabel
                          : t.auth.passwordLabel}
                      </label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("forgot");
                            setError(null);
                            setInfo(null);
                          }}
                          className="text-xs font-semibold text-teal-800 hover:underline"
                        >
                          {t.auth.forgotLink}
                        </button>
                      )}
                    </div>
                    <input
                      id="login-password"
                      type="password"
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
                      }
                      required
                      minLength={mode === "signin" ? 6 : 8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={
                        mode === "signup" || mode === "recovery"
                          ? lang === "hinglish"
                            ? "Kam se kam 8 characters"
                            : "At least 8 characters"
                          : t.auth.passwordPlaceholder
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm text-[#1C1917] outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>
                )}

                {mode === "signup" && (
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E7E2D9] bg-[#FAF7F2] p-3 text-xs leading-snug text-[#44403C]">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      required
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#D6CFC2] text-teal-700 focus:ring-teal-700"
                    />
                    <span>
                      {lang === "hinglish" ? "Main " : "I agree to the "}
                      <Link
                        href="/terms"
                        target="_blank"
                        className="font-semibold text-[#115E59] underline hover:text-teal-800"
                      >
                        Terms
                      </Link>
                      {lang === "hinglish" ? " aur " : " and "}
                      <Link
                        href="/privacy"
                        target="_blank"
                        className="font-semibold text-[#115E59] underline hover:text-teal-800"
                      >
                        Privacy Policy
                      </Link>
                      {lang === "hinglish"
                        ? " se sahmat hoon (manual UPI payment, koi card detail nahi)."
                        : " (manual UPI billing, no card details stored)."}
                    </span>
                  </label>
                )}

                {mode === "recovery" && (
                  <div>
                    <label
                      htmlFor="login-confirm-password"
                      className="block text-xs font-semibold text-[#44403C]"
                    >
                      {t.auth.confirmPasswordLabel}
                    </label>
                    <input
                      id="login-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t.auth.confirmPasswordPlaceholder}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6CFC2] bg-white px-3.5 text-sm text-[#1C1917] outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-[#FDF0F2] p-3 text-xs font-medium text-[#881337]">
                    <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {resolvedInfo && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-[#EFFAF5] p-3 text-xs font-medium text-[#065F46]">
                    <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{resolvedInfo}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? t.auth.submitLoading
                    : mode === "signin"
                    ? t.auth.submitSignIn
                    : mode === "signup"
                    ? t.auth.submitSignUp
                    : mode === "forgot"
                    ? t.auth.submitForgot
                    : t.auth.submitRecovery}
                  {!loading && <IconArrowRight className="h-4 w-4" />}
                </button>

                {mode === "forgot" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setError(null);
                      setInfo(null);
                    }}
                    className="min-h-[42px] w-full rounded-xl border border-[#D6CFC2] px-4 text-xs font-semibold text-[#44403C] transition hover:bg-[#FAF7F2]"
                  >
                    {t.auth.backToSignIn}
                  </button>
                )}
              </form>

              <div className="mt-6 border-t border-[#E7E2D9] pt-4 text-center text-xs text-[#57534E]">
                {t.auth.demoPrompt}{" "}
                <Link
                  href="/demo"
                  className="font-semibold text-teal-800 hover:underline"
                >
                  {t.auth.demoLink}
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
