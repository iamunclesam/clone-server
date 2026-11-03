import React from "react";

export const APP_ICONS: Record<string, (className?: string) => React.ReactNode> = {
  github: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-slate-900 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  ),
  slack: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#E01E5A" d="M6 15a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zm0 2.5a2.5 2.5 0 0 1 2.5-2.5H11v2.5a2.5 2.5 0 1 1-5 0z"/>
      <path fill="#36C5F0" d="M9 6a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0zm-2.5 0A2.5 2.5 0 0 1 9 3.5h2.5V6a2.5 2.5 0 1 1-5 0z"/>
      <path fill="#2EB67D" d="M18 9a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm0-2.5a2.5 2.5 0 0 1-2.5 2.5H13V6.5a2.5 2.5 0 1 1 5 0z"/>
      <path fill="#ECB22E" d="M15 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zm2.5 0a2.5 2.5 0 0 1-2.5 2.5H12.5V18a2.5 2.5 0 1 1 5 0z"/>
    </svg>
  ),
  gmail: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22 6.5V18a2 2 0 0 1-2 2h-3v-8.5L22 6.5z"/>
      <path fill="#34A853" d="M2 6.5V18a2 2 0 0 0 2 2h3v-8.5L2 6.5z"/>
      <path fill="#EA4335" d="M17 4l-5 3.5L7 4H4a2 2 0 0 0-2 2.5L12 14l10-7.5A2 2 0 0 0 20 4h-3z"/>
      <path fill="#FBBC04" d="M7 4h10v3.5L12 11 7 7.5V4z"/>
    </svg>
  ),
  notion: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-slate-900 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M4.459 4.208c.746.606 1.026.56 2.424.466l11.666-.746c.42 0 .047-.326-.093-.42L16.2.986c-.467-.373-.7-.466-1.54-.42L2.73 1.359c-.42.047-.56.28-.373.513l2.102 2.336zm1.12 3.638v14.041c0 .7.373.933 1.12.887l14.28-.887c.746-.047.933-.513.933-1.12V6.726c0-.606-.233-.887-.84-.84l-14.56.84c-.653.047-.933.373-.933 1.12zm13.16.84v12.268l-4.2-2.333V6.353l4.2 2.333zM9.826 8.593h2.333v9.893H9.826V8.593z" />
    </svg>
  ),
  linear: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-indigo-600 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M3.5 18.5L18.5 3.5M3.5 12.5L12.5 3.5M3.5 6.5L6.5 3.5M11.5 20.5L20.5 11.5M17.5 20.5L20.5 17.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),
  calendar: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#4285F4" d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10z"/>
      <path fill="#EA4335" d="M5 4h14v4H5z"/>
      <circle cx="12" cy="14" r="1.5" fill="#34A853" />
      <circle cx="16" cy="14" r="1.5" fill="#4285F4" />
      <circle cx="8" cy="14" r="1.5" fill="#FBBC04" />
    </svg>
  ),
  hubspot: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24" fill="#FF7A59">
      <path d="M18.164 7.844a2.766 2.766 0 00-2.352-1.309c-.61 0-1.163.2-1.614.538L11.53 4.29a3.18 3.18 0 00.123-.865A3.425 3.425 0 008.23 0a3.425 3.425 0 00-3.424 3.425c0 .324.045.638.13.935L2.39 6.906A2.887 2.887 0 00.01 9.42a2.886 2.886 0 002.585 2.868v5.776a3.298 3.298 0 00-1.854 2.96 3.3 3.3 0 006.598 0 3.296 3.296 0 00-1.854-2.96v-5.776c.49-.126.932-.382 1.282-.733l4.31 2.586a2.764 2.764 0 00-.095.72 2.77 2.77 0 105.54 0 2.77 2.77 0 00-2.358-2.74v-4.28z" />
    </svg>
  ),
  stripe: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-indigo-600 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.763-1.444 2.112-1.444 2.517 0 4.158 1.06 4.975 1.67L19.4 3.35C18.069 2.296 15.897 1.5 12.981 1.5c-4.469 0-7.534 2.37-7.534 6.275 0 5.86 8.04 4.887 8.04 7.4 0 .998-.87 1.624-2.33 1.624-2.684 0-4.887-1.426-5.834-2.193L3.6 18.274C5.23 19.645 7.828 20.5 11.082 20.5c4.767 0 7.834-2.37 7.834-6.425 0-6.196-4.94-5.118-4.94-4.925z" />
    </svg>
  ),
  intercom: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-blue-500 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.477 2 2 6.477 2 12c0 1.821.487 3.53 1.338 5L2.05 21.95l5.097-1.282A9.957 9.957 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm-4 12.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm4 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm4 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
    </svg>
  ),
  vercel: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-slate-900 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 1L24 22H0L12 1Z" />
    </svg>
  ),
  sentry: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-slate-900 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M16.5 3L8.5 21H12.5L20.5 3H16.5ZM3.5 21H7.5L11.5 12H7.5L3.5 21Z" />
    </svg>
  ),
  e2b: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-amber-500 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  ),
  jira: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-blue-600 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.571 11.429h-7.714c-2.128 0-3.857 1.729-3.857 3.857v4.857c0 2.128 1.729 3.857 3.857 3.857h7.714v-12.571zm.858-11.429h-4.857c-2.128 0-3.857 1.729-3.857 3.857v7.714h8.714v-11.571zm.857 0v11.571h8.714v-7.714c0-2.128-1.729-3.857-3.857-3.857h-4.857z" />
    </svg>
  ),
  facebook: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  ),
  instagram: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <rect width="20" height="20" x="2" y="2" rx="5" fill="none" stroke="#E1306C" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="#E1306C" strokeWidth="2.2" />
      <circle cx="17.5" cy="6.5" r="1.2" fill="#E1306C" />
    </svg>
  ),
  tiktok: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-slate-900 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.589 6.686a4.793 4.793 0 0 1-3.77-4.245V2h-3.445v13.672a2.896 2.896 0 0 1-5.201 1.743 2.895 2.895 0 0 1 3.107-4.597V9.32a6.34 6.34 0 0 0-8.243 6.035 6.34 6.34 0 0 0 6.34 6.34c3.5 0 6.34-2.84 6.34-6.34V8.583a8.214 8.214 0 0 0 4.872 1.584V6.721a4.84 4.84 0 0 1-.001-.035z" />
    </svg>
  ),
  x: (cls = "w-6 h-6") => (
    <svg className={`${cls} text-slate-900 shrink-0`} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  youtube: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#FF0000" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"/>
      <path fill="#FFF" d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  ),
  gdrive: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#FFBA00" d="M7.708 3.5H16.29L22 13.5H13.418L7.708 3.5z"/>
      <path fill="#0066DA" d="M13.418 13.5H22L17.708 21H9.125l4.293-7.5z"/>
      <path fill="#00AC47" d="M2 13.5L7.708 3.5l4.292 7.5L6.292 21H2z"/>
    </svg>
  ),
  linkedin: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#0A66C2" d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
    </svg>
  ),
  canva: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10" fill="#00C4CC"/>
      <path fill="#FFF" d="M12.8 14.8c-.8.8-1.8 1.2-2.8 1.2-2.3 0-3.8-1.7-3.8-4.2s1.6-4.2 3.9-4.2c1.1 0 1.9.4 2.5 1l-1 1.1c-.4-.4-.9-.7-1.5-.7-1.4 0-2.3 1.1-2.3 2.7 0 1.7 1 2.8 2.4 2.8.7 0 1.3-.3 1.8-.8l.8 1.1z"/>
    </svg>
  ),
  sheets: (cls = "w-6 h-6") => (
    <svg className={`${cls} shrink-0`} viewBox="0 0 24 24">
      <path fill="#0F9D58" d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6z"/>
      <path fill="#FFF" d="M13 3.5V8h4.5L13 3.5zM7 13h10v1.5H7V13zm0 3h10v1.5H7V16zm0-6h6v1.5H7V10z"/>
    </svg>
  ),
};

export function AppIcon({
  provider,
  className = "w-6 h-6",
  fallbackUrl,
}: {
  provider: string;
  className?: string;
  fallbackUrl?: string;
}) {
  const key = provider.toLowerCase();
  const render = APP_ICONS[key];
  if (render) {
    return <>{render(className)}</>;
  }
  if (fallbackUrl) {
    return <img src={fallbackUrl} alt={provider} className={`${className} object-contain`} />;
  }
  return <span className="font-mono text-xs font-bold text-slate-700">{provider[0]?.toUpperCase() ?? "?"}</span>;
}

