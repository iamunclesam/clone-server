"use client";

import React from "react";

export const LLOURA_LOGO_URL =
  "https://res.cloudinary.com/dsaqsxtup/image/upload/v1796162934/lloura_logo_blue_white_wzxwpq.png";

export function LlouraLogoMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LLOURA_LOGO_URL}
      alt="Lloura"
      className={`object-contain select-none ${className}`}
    />
  );
}

export function LlouraLogo({
  className = "",
  markClassName = "w-8 h-8",
  textClassName = "text-xl font-bold tracking-tight text-slate-900",
}: {
  className?: string;
  markClassName?: string;
  textClassName?: string;
}) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <LlouraLogoMark className={markClassName} />
      <span className={textClassName}>Lloura</span>
    </div>
  );
}
