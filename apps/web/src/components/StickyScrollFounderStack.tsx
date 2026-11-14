"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";

interface StackItem {
  id: string;
  title: string;
  dept: string;
  desc: string;
  image: string;
  imageAlt: string;
  badgeHeading: string;
  badgeDetail: string;
  badgeMeta: string;
  caption: string;
  statusBadge: string;
}

const STACK_ITEMS: StackItem[] = [
  {
    id: "engineering",
    title: "Software & Coding",
    dept: "Engineering",
    desc: "Your AI CTO reviews your code, catches bugs before users see them, and gets your updates ready to ship.",
    image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1600&q=85",
    imageAlt: "Founder reviewing automated software code review",
    badgeHeading: "Code Review Finished",
    badgeDetail: "All 52 tests passed · 0 bugs found",
    badgeMeta: "Sarah · AI CTO",
    caption: "Ship quality code faster without hiring an expensive dev team",
    statusBadge: "READY TO SHIP",
  },
  {
    id: "marketing",
    title: "Marketing & Growth",
    dept: "Marketing",
    desc: "Your AI CMO designs launch banners in Canva, writes social threads, and shares your updates everywhere.",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1600&q=85",
    imageAlt: "Marketing founder directing product launch campaign",
    badgeHeading: "Product Launch Ready",
    badgeDetail: "4 graphics designed · Social posts scheduled",
    badgeMeta: "Maya · AI CMO",
    caption: "Grow your audience on autopilot while you sleep",
    statusBadge: "CAMPAIGN READY",
  },
  {
    id: "finance",
    title: "Money & Cash Flow",
    dept: "Finance",
    desc: "Your AI CFO watches your Stripe sales, flags cancellations, and tracks how long your cash will last.",
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1600&q=85",
    imageAlt: "Solo founder reviewing real-time company revenue",
    badgeHeading: "Monthly Revenue: $42,850",
    badgeDetail: "14 months of cash runway remaining",
    badgeMeta: "Alex · AI CFO",
    caption: "Know your exact financial numbers every single day",
    statusBadge: "FINANCES HEALTHY",
  },
  {
    id: "operations",
    title: "Daily Operations",
    dept: "Operations",
    desc: "Your AI Operations team fixes meeting conflicts, organizes company files, and prepares your morning briefing.",
    image: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=1600&q=85",
    imageAlt: "Founder managing daily operations with calm focus",
    badgeHeading: "Your Morning Briefing Is Ready",
    badgeDetail: "Calendar cleared · 3 meetings organized",
    badgeMeta: "David · AI COO",
    caption: "Wake up to an organized inbox and a clear plan for the day",
    statusBadge: "CALENDAR ORGANIZED",
  },
  {
    id: "governance",
    title: "You're in Control",
    dept: "Founder Oversight",
    desc: "Big decisions never happen behind your back. Publishing a post, paying an invoice, or releasing updates always waits for your one-tap sign-off.",
    image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1600&q=85",
    imageAlt: "Solo founder confirming one-tap authorization on mobile phone",
    badgeHeading: "Ready to Launch New Version?",
    badgeDetail: "Waiting for your thumbs up",
    badgeMeta: "You · The Founder",
    caption: "Zero runaway AI. You have the final say on everything that matters",
    statusBadge: "WAITING FOR YOUR APPROVAL",
  },
];

export default function StickyScrollFounderStack() {
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const totalScrollable = rect.height - window.innerHeight;
      if (totalScrollable <= 0) return;

      const scrolled = -rect.top;
      const progress = Math.min(Math.max(scrolled / totalScrollable, 0), 1);

      const index = Math.min(
        Math.floor(progress * STACK_ITEMS.length),
        STACK_ITEMS.length - 1
      );
      setActiveIndex(index);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const activeItem = STACK_ITEMS[activeIndex] || STACK_ITEMS[0];

  const handleSelect = (index: number) => {
    setActiveIndex(index);
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const containerTop = window.scrollY + rect.top;
    const totalScrollable = rect.height - window.innerHeight;
    if (totalScrollable > 0) {
      const targetProgress = (index + 0.35) / STACK_ITEMS.length;
      window.scrollTo({
        top: containerTop + totalScrollable * targetProgress,
        behavior: "smooth",
      });
    }
  };

  return (
    /* Full-screen scale container: 380vh scroll track gives cinematic pacing */
    <div ref={containerRef} className="relative w-full h-[380vh]">
      {/* Sticky Full-Viewport Stage: Fills 88vh and centers vertically */}
      <div className="sticky top-16 lg:top-20 z-20 w-full h-[88vh] min-h-[660px] max-h-[920px] flex items-center justify-center">
        <div className="w-full h-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Card: Deepgram-style Stack Navigation (Full Height) */}
          <div className="lg:col-span-5 h-full flex flex-col">
            <div className="bg-[#050505] border border-white/10 p-8 sm:p-10 lg:p-12 flex flex-col justify-between h-full shadow-2xl">
              <div>
                {/* Eyebrow & Status Count */}
                <div className="flex items-center justify-between mb-8 pb-4 border-b border-white/10">
                  <p className="text-xs font-mono uppercase tracking-[0.25em] text-[#808080] font-medium">
                    YOUR ENTIRE COMPANY IN ONE TAB
                  </p>
                  <span className="text-xs font-mono text-[#2373F4] font-semibold px-2.5 py-0.5 bg-blue-950/40 border border-blue-500/30">
                    0{activeIndex + 1} / 0{STACK_ITEMS.length}
                  </span>
                </div>

                {/* Vertical Stack List with Large Expansive Typography */}
                <div className="space-y-4 lg:space-y-6 my-6">
                  {STACK_ITEMS.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleSelect(idx)}
                        type="button"
                        className="w-full text-left transition-all duration-200 group flex items-baseline justify-between focus:outline-none py-1.5"
                      >
                        <span
                          className={`text-2xl sm:text-3xl lg:text-4xl xl:text-[2.65rem] font-light tracking-tight transition-all duration-200 ${
                            isActive
                              ? "text-white font-medium pl-4 border-l-2 border-[#2373F4]"
                              : "text-[#4b4b4b] hover:text-[#888888]"
                          }`}
                        >
                          {item.title}
                        </span>
                        {isActive && (
                          <span className="text-xs font-mono text-[#2373F4] uppercase tracking-wider ml-3 shrink-0">
                            {`0${idx + 1}`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Segmented Progress Track & Bottom Action Controls */}
              <div className="pt-6">
                <div className="w-full grid grid-cols-5 gap-2 mb-8">
                  {STACK_ITEMS.map((_, i) => (
                    <div
                      key={i}
                      className={`h-1 transition-all duration-300 ${
                        i <= activeIndex ? "bg-[#2373F4]" : "bg-white/10"
                      }`}
                    />
                  ))}
                </div>

                <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-4">
                  <Link
                    href="/signup"
                    className="px-8 py-3.5 bg-[#2373F4] hover:bg-[#1b5fc9] text-white text-xs uppercase tracking-widest font-semibold transition-colors"
                    id="stack-signup-btn"
                  >
                    Try for Free
                  </Link>
                  <Link
                    href="#dashboard"
                    className="px-8 py-3.5 bg-transparent hover:bg-white/5 border border-white/20 text-white text-xs uppercase tracking-widest font-semibold transition-colors"
                    id="stack-explore-btn"
                  >
                    Explore Platform
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sticky Card: Cinematic Real Humans Photography + Dynamic Frosted Glass HUD */}
          <div className="lg:col-span-7 h-full flex flex-col">
            <div className="relative w-full h-full overflow-hidden bg-black border border-white/10 shadow-2xl">
              {/* Cinematic Background Human Photos with Smooth Crossfade */}
              {STACK_ITEMS.map((item, idx) => {
                const isVisible = idx === activeIndex;
                return (
                  <div
                    key={item.id}
                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                      isVisible ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      className="w-full h-full object-cover filter contrast-110"
                      loading="lazy"
                    />
                    {/* Dark gradient scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/40" />
                  </div>
                );
              })}

              {/* Top Status Bar on Image */}
              <div className="absolute top-6 left-6 right-6 lg:top-8 lg:left-8 lg:right-8 z-30 flex items-center justify-between">
                <div className="px-3.5 py-1.5 bg-black/85 backdrop-blur-md border border-white/15 text-xs font-mono text-white tracking-wider uppercase font-semibold">
                  {activeItem.dept}
                </div>
                <div className="px-3.5 py-1.5 bg-black/85 backdrop-blur-md border border-emerald-500/40 text-xs font-mono text-emerald-400 tracking-wider uppercase font-semibold flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {activeItem.statusBadge}
                </div>
              </div>

              {/* Floating Frosted Glass Mission Control Badge */}
              <div className="absolute top-1/2 left-6 right-6 lg:left-12 lg:right-12 -translate-y-1/2 z-30 flex justify-center">
                <div className="max-w-xl w-full bg-black/70 backdrop-blur-2xl border border-white/20 p-6 sm:p-8 lg:p-9 shadow-2xl transition-all duration-300">
                  <div className="text-base sm:text-lg lg:text-xl font-normal text-white tracking-tight mb-2">
                    {activeItem.badgeHeading}
                  </div>
                  <div className="text-xs sm:text-sm font-mono text-[#2373F4] font-semibold mb-4">
                    [{activeItem.badgeMeta}]
                  </div>
                  <div className="text-xs sm:text-sm font-mono text-slate-200 flex items-center gap-2.5">
                    <span className="text-emerald-400 text-sm">●</span>
                    {activeItem.badgeDetail}
                  </div>
                </div>
              </div>

              {/* Bottom Caption Overlay */}
              <div className="absolute bottom-6 left-6 right-6 lg:bottom-8 lg:left-8 lg:right-8 z-30">
                <div className="p-5 lg:p-6 bg-black/80 backdrop-blur-md border border-white/10">
                  <p className="text-base sm:text-lg lg:text-xl font-light text-white tracking-tight">
                    {activeItem.caption}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-400 mt-2 line-clamp-1 font-mono">
                    {activeItem.desc}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
