"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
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
    window.location.search.includes("type=recovery")
  );
}

export function LoginView() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(configured);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setCheckingSession(false);
      return;
    }

    const recoveryDetected = isRecoveryUrl();
    if (recoveryDetected) {
      setMode("recovery");
      setCheckingSession(false);
    }

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setMode("recovery");
        setError(null);
        setInfo("Email link verify ho gaya. Ab apna naya password set karein.");
        setCheckingSession(false);
      }
    });

    if (!recoveryDetected) {
      supabase.auth
        .getSession()
        .then(({ data }) => {
          if (data.session && !isRecoveryUrl()) {
            router.replace("/app");
          } else {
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

  async function handleGoogleLogin() {
    setError(null);
    setInfo(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Supabase abhi configured nahi hai.");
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
        setError("Google login abhi setup ho raha hai, email se login karein.");
        setGoogleLoading(false);
      }
    } catch {
      setError("Google login abhi setup ho raha hai, email se login karein.");
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Supabase abhi configured nahi hai.");
      return;
    }

    if (mode === "recovery") {
      if (password.length < 6) {
        setError("Naya password kam se kam 6 characters ka hona chahiye.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Dono password match nahi kar rahe hain.");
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
          err instanceof Error
            ? err.message
            : "Password update nahi ho paya. Dobara reset link mangayein."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Sahi email address daalein.");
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
        setInfo(
          "Password reset link aapke email par bhej diya gaya hai. Inbox (aur Spam folder) check karein."
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Reset link nahi bhej sake. Thodi der baad koshish karein."
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setError("Password kam se kam 6 characters ka hona chahiye.");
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
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          router.replace("/app");
        } else {
          setInfo(
            "Account ban gaya! Apna email check karke verification link click karein, phir Sign In karein."
          );
          setMode("signin");
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Login nahi ho paya. Dobara koshish karein."
      );
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-teal-200 border-t-teal-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Session check ho raha hai...
          </p>
        </div>
      </div>
    );
  }

  const heading =
    mode === "signin"
      ? "Owner Login"
      : mode === "signup"
      ? "Naya Library Account Banayein"
      : mode === "forgot"
      ? "Password Reset Karein"
      : "Naya Password Set Karein";

  const subheading =
    mode === "signin"
      ? "Apni study library manage karne ke liye login karein."
      : mode === "signup"
      ? "14 din free trial, card nahi chahiye. Account banakar apni seats setup karein."
      : mode === "forgot"
      ? "Apna registered email daalein, hum reset link bhej denge."
      : "Apne account ke liye naya secure password chunein.";

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-8 flex justify-center">
          <Link href="/">
            <Logo />
          </Link>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">{heading}</h1>
          <p className="mt-1 text-sm text-slate-500">{subheading}</p>

          {!configured ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <IconAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">
                    Supabase mode abhi connect nahi hai
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-800">
                    <code className="rounded bg-amber-100 px-1 py-0.5">
                      .env.local
                    </code>{" "}
                    me Supabase URL aur anon key add karne ke baad real owner
                    login chalu ho jayega. Tab tak interactive demo use karein!
                  </p>
                </div>
              </div>
              <Link
                href="/demo"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
              >
                Open Interactive Demo
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/"
                className="block w-full rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Back to Home
              </Link>
            </div>
          ) : (
            <>
              {(mode === "signin" || mode === "signup") && (
                <>
                  {/* Mode Toggle */}
                  <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signin");
                        setError(null);
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold transition ${
                        mode === "signin"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signup");
                        setError(null);
                      }}
                      className={`rounded-lg py-2 text-xs font-semibold transition ${
                        mode === "signup"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>

                  {/* Google OAuth Button */}
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={googleLoading || loading}
                    className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <GoogleIcon className="h-4 w-4 shrink-0" />
                    {googleLoading
                      ? "Google se connect ho raha hai..."
                      : "Google se login karein"}
                  </button>

                  {/* Divider */}
                  <div className="relative my-5">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] font-medium uppercase tracking-wide">
                      <span className="bg-white px-2.5 text-slate-400">
                        ya email se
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
                {mode !== "recovery" && (
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email Address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@library.com"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                )}

                {mode !== "forgot" && (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="login-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        {mode === "recovery" ? "Naya Password" : "Password"}
                      </label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("forgot");
                            setError(null);
                            setInfo(null);
                          }}
                          className="text-xs font-semibold text-teal-700 hover:underline"
                        >
                          Password bhool gaye?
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
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kam se kam 6 characters"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                )}

                {mode === "recovery" && (
                  <div>
                    <label
                      htmlFor="login-confirm-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password Dobara Daalein
                    </label>
                    <input
                      id="login-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Wahi password confirm karein"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                    <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {info && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    <IconCheck className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{info}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || googleLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? "Please wait..."
                    : mode === "signin"
                    ? "Sign In karein"
                    : mode === "signup"
                    ? "Account banayein"
                    : mode === "forgot"
                    ? "Reset Link Bhejein"
                    : "Password Update Karein"}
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
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Sign In par wapas jayein
                  </button>
                )}
              </form>

              <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
                Pehle try karna hai?{" "}
                <Link
                  href="/demo"
                  className="font-semibold text-teal-700 hover:underline"
                >
                  Public Demo dekhein
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
