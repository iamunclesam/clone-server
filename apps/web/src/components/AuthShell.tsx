"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LlouraLogoMark } from "@/components/LlouraLogo";

const AUTH_VIDEOS = [
  "https://res.cloudinary.com/dsaqsxtup/video/upload/v1796162629/9047376-hd_1080_1920_24fps_xbnr5s.mp4",
  "https://res.cloudinary.com/dsaqsxtup/video/upload/v1796162812/9047506-hd_1080_1920_24fps_oxools.mp4",
];

interface AuthShellProps {
  mode: "login" | "signup";
  headlineTop: string;
  headlineAccent: string;
  description: string;
  children: ReactNode;
}

export function AuthShell({
  mode,
  headlineTop,
  headlineAccent,
  description,
  children,
}: AuthShellProps) {
  const isLogin = mode === "login";
  const [activeVideo, setActiveVideo] = useState(isLogin ? 0 : 1);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    videoRefs.current.forEach((el, idx) => {
      if (!el) return;
      if (idx === activeVideo) {
        el.currentTime = 0;
        el.play().catch(() => {});
      } else {
        el.pause();
      }
    });
  }, [activeVideo]);

  return (
    <div className="min-h-screen bg-[#000000] text-white flex flex-col selection:bg-[#2373F4] selection:text-white">
      {/* Top Navigation */}
      <header className="w-full border-b border-white/12 bg-[#000000] relative z-20">
        <div className="w-full px-6 sm:px-10 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-white hover:opacity-85 transition-opacity"
          >
            <LlouraLogoMark className="w-6 h-6 shrink-0" />
            <span className="text-[1.05rem] font-medium tracking-[-0.01em]">Lloura</span>
          </Link>

          <div className="flex items-center gap-4 text-xs sm:text-sm">
            <span className="hidden sm:inline text-[#A1A1AA]">
              {isLogin ? "New to Lloura?" : "Already have an account?"}
            </span>
            <Link
              href={isLogin ? "/signup" : "/login"}
              className="px-4 py-2 border border-white/25 text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-white hover:text-black transition-colors duration-200"
            >
              {isLogin ? "Create account" : "Sign in"}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split Grid */}
      <main className="flex-1 w-full grid grid-cols-1 lg:grid-cols-12">
        {/* Left Full-Bleed Vertical Video Panel */}
        <section
          aria-label="Lloura showcase"
          className="hidden lg:flex lg:col-span-6 relative overflow-hidden border-r border-white/12 bg-[#000000] min-h-[calc(100vh-4rem)]"
        >
          {AUTH_VIDEOS.map((src, idx) => (
            <video
              key={src}
              ref={(el) => {
                videoRefs.current[idx] = el;
              }}
              src={src}
              autoPlay={idx === activeVideo}
              muted
              playsInline
              preload="auto"
              onEnded={() => setActiveVideo((prev) => (prev + 1) % AUTH_VIDEOS.length)}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
                idx === activeVideo ? "opacity-100 z-0" : "opacity-0 z-0 pointer-events-none"
              }`}
            />
          ))}

          {/* Scrim for Swiss typography contrast while keeping video clear */}
          <div
            className="absolute inset-0 z-10 pointer-events-none"
            style={{
              background:
                "linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.35) 38%, rgba(0,0,0,0.12) 72%, rgba(0,0,0,0.35) 100%)",
            }}
          />

          {/* Bottom Editorial Caption & Minimal Clip Switcher */}
          <div className="relative z-20 mt-auto w-full p-10 xl:p-14 flex items-end justify-between gap-8">
            <div className="max-w-lg">
              <div className="w-8 h-[2px] bg-[#2373F4] mb-5" />
              <h1 className="text-3xl xl:text-[2.75rem] font-light tracking-[-0.025em] leading-[1.1] text-white">
                {headlineTop}
                <br />
                <span className="text-[#2373F4] font-normal">{headlineAccent}</span>
              </h1>
              <p className="mt-4 text-sm xl:text-base text-[#D4D4D8] leading-relaxed">
                {description}
              </p>
            </div>

            <div className="flex items-center gap-2 pb-1 shrink-0" aria-label="Switch background clip">
              {AUTH_VIDEOS.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setActiveVideo(idx)}
                  aria-label={`Play clip ${idx + 1}`}
                  className={`h-[2px] transition-all duration-200 cursor-pointer ${
                    idx === activeVideo
                      ? "w-8 bg-[#2373F4]"
                      : "w-4 bg-white/35 hover:bg-white/70"
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Right Form Column */}
        <section className="lg:col-span-6 flex flex-col justify-between bg-[#000000]">
          <div className="flex-1 flex flex-col justify-center px-6 sm:px-10 xl:px-16 py-12 sm:py-16">
            <div className="w-full max-w-[420px] mx-auto">
              {children}
            </div>
          </div>

          {/* Bottom Bar */}
          <footer className="w-full border-t border-white/12 px-6 sm:px-10 xl:px-16 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 font-mono text-[11px] text-[#71717A] tracking-[0.04em]">
            <span>© 2026 Lloura</span>
            <div className="flex items-center gap-6">
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <a href="mailto:support@lloura.ai" className="hover:text-white transition-colors">
                Support
              </a>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
