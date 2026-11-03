"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { LlouraLogoMark } from "@/components/LlouraLogo";

const HERO_SLIDES = [
  {
    headline: "One Platform to Streamline Your Autonomous AI Workforce",
    subheadline:
      "Deploy Loura as your central company intelligence, with specialized AI executives in engineering, growth, and operations executing with verified evidence.",
  },
  {
    headline: "Specialist Clones with Verified Authority & Proof",
    subheadline:
      "Empower dedicated AI executives with clear role boundaries, server-enforced permissions, and verifiable execution history.",
  },
  {
    headline: "Continuous Discovery & Deep Company Knowledge",
    subheadline:
      "Keep your entire company in sync with automated knowledge indexing across code repositories, project roadmaps, and customer communications.",
  },
];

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
  const [socialNotice, setSocialNotice] = useState<string | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await register(email, password, fullName);
      const targetUrl = `/onboarding${companyName.trim() ? `?name=${encodeURIComponent(companyName.trim())}` : ""}`;
      router.push(targetUrl);
    } catch (err: any) {
      setError(err?.message || "Registration failed. Please check inputs.");
    } finally {
      setLoading(false);
    }
  };

  const handleSocialClick = (provider: string) => {
    setSocialNotice(`Direct ${provider} sign-up is disabled in this environment. Please create your workspace with work email and password below.`);
    setTimeout(() => setSocialNotice(null), 6000);
  };

  return (
    <div className="min-h-screen bg-[#ede8e1] text-slate-900 flex items-center justify-center p-3 sm:p-5 lg:p-8 font-sans selection:bg-[#2373F4] selection:text-white">
      <div className="w-full max-w-[1280px] min-h-[92vh] bg-white lg:bg-transparent rounded-[32px] sm:rounded-[36px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-5 xl:gap-6 shadow-2xl items-stretch">
        
        {/* Left Column: Dark Hero Card */}
        <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 relative bg-[#0c0d10] text-white rounded-[32px] overflow-hidden flex-col justify-between p-10 xl:p-14 border border-white/5 shadow-2xl">
          {/* Subtle warm amber/radial ambient glow in top-right */}
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-gradient-to-bl from-amber-500/25 via-[#2373F4]/15 to-transparent blur-3xl pointer-events-none" />

          {/* Top spacer */}
          <div className="w-full flex items-center justify-between z-10">
            <span className="text-[11px] font-mono tracking-wider text-slate-400 uppercase">Autonomous AI Workforce</span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F2F7A0] text-slate-950">
              Lloura OS
            </span>
          </div>

          {/* Centered Hero Content */}
          <div className="my-auto flex flex-col items-center text-center max-w-sm mx-auto z-10 py-6">
            {/* Glossy App Icon Tile */}
            <div className="w-20 h-20 xl:w-24 xl:h-24 rounded-2xl xl:rounded-3xl bg-gradient-to-b from-[#242730] to-[#121317] border border-white/10 shadow-[0_24px_50px_rgba(0,0,0,0.85)] flex items-center justify-center mb-8 relative group transition-transform duration-300 hover:scale-105">
              <div className="absolute inset-0 rounded-2xl xl:rounded-3xl bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
              <LlouraLogoMark className="w-11 h-11 xl:w-13 xl:h-13" />
            </div>

            {/* Headline */}
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight min-h-[4rem] flex items-center justify-center">
              {HERO_SLIDES[currentSlide].headline}
            </h2>

            {/* Subheadline */}
            <p className="text-xs sm:text-sm text-slate-400 mt-4 leading-relaxed min-h-[3.5rem]">
              {HERO_SLIDES[currentSlide].subheadline}
            </p>

            {/* Carousel Pagination Dots */}
            <div className="flex items-center gap-2 mt-8">
              {HERO_SLIDES.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  className={`transition-all duration-300 rounded-full h-1.5 cursor-pointer ${
                    currentSlide === idx ? "w-6 bg-white" : "w-1.5 bg-white/30 hover:bg-white/60"
                  }`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Bottom metadata */}
          <div className="z-10 text-[11px] font-mono text-slate-500 text-center">
            Loura Intelligence · Multi-Agent Runtime Engine
          </div>
        </div>

        {/* Right Column: Clean White Form Card */}
        <div className="lg:col-span-7 xl:col-span-7 bg-white text-slate-900 rounded-[32px] p-6 sm:p-10 xl:p-14 flex flex-col justify-between shadow-xl lg:shadow-2xl border border-slate-200/80 min-h-[640px]">
          
          {/* Top Header Bar */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100/80">
            <Link href="/" className="group flex items-center gap-2.5">
              <LlouraLogoMark className="w-8 h-8" />
              <span className="text-xl font-bold tracking-tight text-slate-900 group-hover:text-[#2373F4] transition-colors">
                Lloura
              </span>
            </Link>

            <div className="text-xs sm:text-sm text-slate-600">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-slate-900 underline underline-offset-4 hover:text-[#2373F4] transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>

          {/* Center Form Section */}
          <div className="w-full max-w-md mx-auto my-auto py-6 sm:py-8">
            <div className="text-center mb-6">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Welcome to Lloura!
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-2">
                Please enter your details to create your account
              </p>
            </div>

            {/* Error & Notices */}
            {error && (
              <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium rounded-xl flex items-center gap-2.5 animate-fadeIn">
                <svg className="w-4 h-4 shrink-0 text-rose-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" /><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            {socialNotice && (
              <div className="mb-5 p-3.5 bg-blue-50 border border-blue-200 text-blue-900 text-xs rounded-xl flex items-center gap-2.5 animate-fadeIn">
                <svg className="w-4 h-4 shrink-0 text-blue-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" /><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01" />
                </svg>
                <span>{socialNotice}</span>
              </div>
            )}

            {/* Social Auth Buttons */}
            <div className="space-y-3 mb-6">
              <button
                type="button"
                onClick={() => handleSocialClick("Google")}
                className="w-full bg-white hover:bg-slate-50 border border-slate-200/90 hover:border-slate-300 text-slate-700 font-medium text-xs sm:text-sm py-3 px-4 rounded-xl transition-all shadow-xs flex items-center justify-center gap-3 cursor-pointer"
              >
                {/* Google Colorful G SVG */}
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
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
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={() => handleSocialClick("Apple")}
                className="w-full bg-white hover:bg-slate-50 border border-slate-200/90 hover:border-slate-300 text-slate-700 font-medium text-xs sm:text-sm py-3 px-4 rounded-xl transition-all shadow-xs flex items-center justify-center gap-3 cursor-pointer"
              >
                {/* Apple Icon */}
                <svg className="w-4 h-4 shrink-0 fill-current text-slate-900" viewBox="0 0 170 170">
                  <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.69-7.85-11.97-14.42-6.19-9.57-11.1-20.91-14.75-34.02-3.65-13.1-5.48-25.29-5.48-36.57 0-14.13 3.65-25.79 10.96-34.98 7.3-9.19 16.51-13.88 27.63-14.08 4.7 0 9.87 1.25 15.52 3.75 5.66 2.5 9.77 3.8 12.33 3.91 2.34-.11 6.55-1.46 12.63-4.04 6.08-2.58 11.16-3.8 15.24-3.65 14.13.76 25.12 5.92 32.96 15.48-12.5 7.61-18.64 17.84-18.42 30.67.22 10.12 4.13 18.55 11.75 25.29 7.61 6.74 16.48 10.55 26.6 11.42-2.39 7.29-5.18 14.34-8.37 21.15zM119.22 31.85c0-7.29 2.67-14.24 8.01-20.85 5.34-6.61 11.96-10.66 19.86-12.15.22 1.41.33 2.72.33 3.91 0 7.39-2.78 14.46-8.34 21.2-5.56 6.74-12.29 10.76-20.19 12.06-.22-1.3-.33-2.6-.33-3.91z" />
                </svg>
                <span>Continue with Apple</span>
              </button>
            </div>

            {/* Divider */}
            <div className="relative flex items-center justify-center my-6">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-xs text-slate-400 font-medium shrink-0">
                Or sign up with
              </span>
            </div>

            {/* Signup Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2373F4] focus:ring-2 focus:ring-[#2373F4]/15 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                    Workspace Name
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Corp"
                    className="w-full bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2373F4] focus:ring-2 focus:ring-[#2373F4]/15 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="johndoe@mail.com"
                  className="w-full bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2373F4] focus:ring-2 focus:ring-[#2373F4]/15 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="minimum 8 character"
                    className="w-full bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-3 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2373F4] focus:ring-2 focus:ring-[#2373F4]/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      /* Eye Off */
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                      </svg>
                    ) : (
                      /* Eye */
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 bg-gradient-to-r from-[#f59e0b] via-[#f59e0b] to-[#ea580c] hover:opacity-95 text-white font-semibold text-sm rounded-xl transition-all shadow-lg shadow-amber-500/20 active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Creating Workspace...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Workspace</span>
                      <span>→</span>
                    </>
                  )}
                </button>
              </div>

              {/* Terms note */}
              <div className="text-center pt-2">
                <p className="text-[11px] text-slate-400">
                  By continuing, you agree to Lloura&apos;s Terms of Service and Privacy Policy.
                </p>
              </div>
            </form>
          </div>

          {/* Bottom Footer Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100/80 text-xs text-slate-500">
            <div>© 2026 Lloura</div>
            <div className="flex items-center gap-6">
              <Link href="#" className="hover:text-slate-900 transition-colors">
                Privacy Policy
              </Link>
              <Link href="#" className="hover:text-slate-900 transition-colors">
                Support
              </Link>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
