"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { AuthShell } from "@/components/AuthShell";

export default function SignupPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register(email, password, fullName);
      const targetUrl = `/onboarding${companyName.trim() ? `?name=${encodeURIComponent(companyName.trim())}` : ""}`;
      router.push(targetUrl);
    } catch (err: any) {
      setError(err?.message || "Could not create your account. Check your details and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      mode="signup"
      headlineTop="Set up your workspace"
      headlineAccent="in under five minutes."
      description="Create your account, connect the apps you already use, and keep final approval on every major move."
    >
      <div className="border-t-2 border-[#2373F4] pt-7">
        <div className="inline-flex items-center gap-3 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#2373F4] mb-4">
          <span className="w-4 h-[2px] bg-[#2373F4] inline-block" />
          <span>Get started</span>
        </div>

        <h2 className="text-3xl font-light tracking-[-0.02em] text-white">
          Create your account
        </h2>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          Enter your details below to set up your company workspace.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-6 px-4 py-3 border border-red-500/30 border-l-2 border-l-red-500 bg-[#0d0505] text-xs text-red-300 leading-relaxed"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="signup-name"
                className="block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#A1A1AA] mb-2"
              >
                Full name
              </label>
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full rounded-none bg-[#060606] border border-white/15 hover:border-white/30 focus:border-[#2373F4] focus:outline-none px-4 py-3 text-sm text-white placeholder:text-[#71717A] transition-colors duration-200"
              />
            </div>

            <div>
              <label
                htmlFor="signup-company"
                className="block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#A1A1AA] mb-2"
              >
                Company name
              </label>
              <input
                id="signup-company"
                type="text"
                autoComplete="organization"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Northwind"
                className="w-full rounded-none bg-[#060606] border border-white/15 hover:border-white/30 focus:border-[#2373F4] focus:outline-none px-4 py-3 text-sm text-white placeholder:text-[#71717A] transition-colors duration-200"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#A1A1AA] mb-2"
            >
              Work email
            </label>
            <input
              id="signup-email"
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
            <label
              htmlFor="signup-password"
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#A1A1AA] mb-2"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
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
              {loading ? "Creating workspace..." : "Create workspace"}
            </button>
          </div>
        </form>

        <div className="mt-8 pt-6 border-t border-white/12 flex items-center justify-between text-xs text-[#A1A1AA]">
          <span>Already have an account?</span>
          <Link
            href="/login"
            className="text-white font-medium hover:text-[#2373F4] underline underline-offset-4 transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
