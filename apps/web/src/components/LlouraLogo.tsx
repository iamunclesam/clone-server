"use client";

import React from "react";

export function LlouraLogoMark({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="22" cy="22" r="21" fill="#0C0D10" stroke="#2373F4" strokeWidth="1.5" />
      {/* Outer Orbital Crescent in Lloura Primary #2373F4 */}
      <path
        d="M22 8C14.27 8 8 14.27 8 22C8 29.73 14.27 36 22 36C26.85 36 31.08 33.54 33.6 29.83C32.14 30.25 30.59 30.48 28.98 30.48C21.46 30.48 15.37 24.39 15.37 16.87C15.37 13.24 16.8 9.94 19.14 7.51C20.07 7.43 21.03 7.39 22 7.39V8Z"
        fill="#2373F4"
      />
      {/* Luminous Inner Core in Lloura Secondary #F2F7A0 */}
      <path
        d="M29.2 14.2C26.4 17.5 25.3 21.4 26.4 25.8C29.7 24.7 33 21.9 34.6 18C32.7 15.5 30.6 14.4 29.2 14.2Z"
        fill="#F2F7A0"
      />
      {/* Precision Core Spark */}
      <circle cx="28.6" cy="20" r="2.5" fill="#FFFFFF" />
    </svg>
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

