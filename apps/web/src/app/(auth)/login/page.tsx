"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { AuthShell } from "@/components/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setForgotNotice(null);
    try {
      await login(email, password);
      router.push("/overview");
    } catch (err: any) {
      setError(err?.message || "Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    setError(null);
    if (!email.trim()) {
      setForgotNotice("Enter your email address first, then select Forgot password.");
    } else {
      setForgotNotice(`If an account exists for ${email.trim()}, reset instructions have been sent.`);
    }
  };

  return (
    <AuthShell
      mode="login"
      headlineTop="Run your company"
      headlineAccent="on your own terms."
      description="Sign in to review tasks, approve releases, and manage your connected tools from one place."
    >
      <div className="border-t-2 border-[#2373F4] pt-7">
        <div className="inline-flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#2373F4] mb-4">
          <span className="w-4 h-[2px] bg-[#2373F4] inline-block" />
          <span>Sign in</span>
        </div>

        <h2 className="text-3xl font-light tracking-[-0.02em] text-white">
          Sign in to Lloura
        </h2>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          Enter your email and password to open your workspace.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-6 px-4 py-3 border border-red-500/30 border-l-2 border-l-red-500 bg-[#0d0505] text-xs text-red-300 leading-relaxed"
          >
            {error}
          </div>
        )}

        {forgotNotice && (
          <div
            role="status"
            className="mt-6 px-4 py-3 border border-[#2373F4]/35 border-l-2 border-l-[#2373F4] bg-[#050914] text-xs text-blue-200 leading-relaxed"
          >
            {forgotNotice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label
              htmlFor="login-email"
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#A1A1AA] mb-2"
            >
              Work email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-none bg-[#060606] border border-white/15 hover:border-white/30 focus:border-[#2373F4] focus:outline-none px-4 py-3 text-sm text-white placeholder:text-[#71717A] transition-colors duration-200"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="login-password"
                className="block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#A1A1AA]"
              >
                Password
              </label>
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-xs text-[#A1A1AA] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-none bg-[#060606] border border-white/15 hover:border-white/30 focus:border-[#2373F4] focus:outline-none px-4 py-3 pr-16 text-sm text-white placeholder:text-[#71717A] transition-colors duration-200"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] uppercase tracking-[0.08em] text-[#71717A] hover:text-white transition-colors px-1 py-1 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-none py-3.5 px-6 bg-[#2373F4] hover:bg-[#1b5ecc] border border-[#2373F4] hover:border-[#1b5ecc] text-white text-xs font-semibold uppercase tracking-[0.1em] transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </div>
        </form>

        <div className="mt-8 pt-6 border-t border-white/12 flex items-center justify-between text-xs text-[#A1A1AA]">
          <span>No account yet?</span>
          <Link
            href="/signup"
            className="text-white font-medium hover:text-[#2373F4] underline underline-offset-4 transition-colors"
          >
            Create a workspace
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
