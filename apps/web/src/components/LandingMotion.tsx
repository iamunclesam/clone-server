"use client";

import { useEffect } from "react";

/**
 * Drives landing-page motion without extra deps:
 * - .lp-reveal / .lp-window / .lp-term / .lp-step  -> add .is-in / .in on enter
 * - .lp-statement .w                                -> words light up with scroll
 * - .lp-steps-progress                              -> timeline fill follows scroll
 * - .lp-card                                        -> cursor spotlight (--mx/--my)
 */
export default function LandingMotion() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.classList.add(el.classList.contains("lp-step") ? "in" : "is-in");
          io.unobserve(el);
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" }
    );
    document.querySelectorAll(".lp-reveal, .lp-window, .lp-term, .lp-step").forEach((el) => io.observe(el));

    const words = Array.from(document.querySelectorAll<HTMLElement>(".lp-statement .w"));
    const statement = document.querySelector<HTMLElement>(".lp-statement");
    const steps = document.querySelector<HTMLElement>(".lp-steps");
    const progress = document.querySelector<HTMLElement>(".lp-steps-progress");

    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const vh = window.innerHeight;
        if (statement && words.length) {
          const r = statement.getBoundingClientRect();
          const p = Math.min(1, Math.max(0, (vh * 0.8 - r.top) / (r.height + vh * 0.3)));
          const lit = Math.round(p * words.length);
          words.forEach((w, i) => w.classList.toggle("lit", i < lit));
        }
        if (steps && progress) {
          const r = steps.getBoundingClientRect();
          const p = Math.min(1, Math.max(0, (vh * 0.6 - r.top) / r.height));
          progress.style.height = `${p * (r.height - 20)}px`;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const onMove = (ev: PointerEvent) => {
      const card = (ev.target as HTMLElement).closest<HTMLElement>(".lp-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${ev.clientX - r.left}px`);
      card.style.setProperty("--my", `${ev.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointermove", onMove);
    };
  }, []);

  return null;
}
