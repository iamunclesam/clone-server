// Exact Lloura Brand Mark & Crisp Native Tool SVG Icons (100% offline vector)

export function llouraLogoSVG(size = 44, idPrefix = 'll') {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="22" cy="22" r="21" fill="#0C0D10" stroke="#2373F4" stroke-width="1.5" />
      <path d="M22 8C14.27 8 8 14.27 8 22C8 29.73 14.27 36 22 36C26.85 36 31.08 33.54 33.6 29.83C32.14 30.25 30.59 30.48 28.98 30.48C21.46 30.48 15.37 24.39 15.37 16.87C15.37 13.24 16.8 9.94 19.14 7.51C20.07 7.43 21.03 7.39 22 7.39V8Z" fill="#2373F4" />
      <path d="M29.2 14.2C26.4 17.5 25.3 21.4 26.4 25.8C29.7 24.7 33 21.9 34.6 18C32.7 15.5 30.6 14.4 29.2 14.2Z" fill="#F2F7A0" />
      <circle cx="28.6" cy="20" r="2.5" fill="#FFFFFF" />
    </svg>
  `;
}

export const TOOL_ICONS = {
  GitHub: `<svg viewBox="0 0 24 24" fill="#ffffff"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-1.94c-3.2.7-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.13v3.16c0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>`,
  Stripe: `<svg viewBox="0 0 24 24" fill="none"><rect width="24" height="24" rx="4" fill="#635BFF"/><path d="M11.2 9.4c0-.72.6-1 1.56-1 1.4 0 3.16.43 4.55 1.18V5.95A12.1 12.1 0 0 0 12.76 5c-3.7 0-6.16 1.94-6.16 5.17 0 5.05 6.95 4.24 6.95 6.42 0 .85-.74 1.12-1.78 1.12-1.54 0-3.51-.63-5.07-1.48v3.68c1.73.75 3.48 1.09 5.07 1.09 3.8 0 6.41-1.88 6.41-5.15-.01-5.45-6.98-4.48-6.98-6.45Z" fill="#fff"/></svg>`,
  Slack: `<svg viewBox="0 0 24 24" fill="none"><path d="M6 15a2 2 0 1 1-2-2h2v2Zm1 0a2 2 0 0 1 4 0v5a2 2 0 1 1-4 0v-5Z" fill="#E01E5A"/><path d="M9 6a2 2 0 1 1 2-2v2H9Zm0 1a2 2 0 0 1 0 4H4a2 2 0 1 1 0-4h5Z" fill="#36C5F0"/><path d="M18 9a2 2 0 1 1 2 2h-2V9Zm-1 0a2 2 0 0 1-4 0V4a2 2 0 1 1 4 0v5Z" fill="#2EB67D"/><path d="M15 18a2 2 0 1 1-2 2v-2h2Zm0-1a2 2 0 0 1 0-4h5a2 2 0 1 1 0 4h-5Z" fill="#ECB22E"/></svg>`,
  Vercel: `<svg viewBox="0 0 24 24" fill="#ffffff"><path d="M12 3L22.5 20.5H1.5L12 3Z"/></svg>`,
  Linear: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#5E6AD2"/><path d="M5.2 14.4L9.6 18.8M4.6 10.6L13.4 19.4M6.8 6.8L17.2 17.2" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  Canva: `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10.5" fill="#00C4CC"/><path d="M15.4 14.3c-.9 1.6-2.4 2.5-4.1 2.5-2.6 0-4.4-2.1-4.4-5.1 0-3.2 2-5.5 4.8-5.5 1.8 0 3.1.9 3.6 2.1" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  Figma: `<svg viewBox="0 0 24 24" fill="none"><path d="M9 3h3v6H9a3 3 0 0 1 0-6Z" fill="#F24E1E"/><path d="M12 3h3a3 3 0 0 1 0 6h-3V3Z" fill="#FF7262"/><path d="M12 9h3a3 3 0 1 1 0 6h-3V9Z" fill="#1ABCFE"/><path d="M9 9h3v6H9a3 3 0 0 1 0-6Z" fill="#A259FF"/><path d="M9 15h3v3a3 3 0 1 1-3-3Z" fill="#0ACF83"/></svg>`,
  Gmail: `<svg viewBox="0 0 24 24" fill="none"><rect x="2" y="4.5" width="20" height="15" rx="2" fill="#fff"/><path d="M2 6.5l10 7 10-7" stroke="#EA4335" stroke-width="2.6" stroke-linejoin="round"/><path d="M4 19.5V8l8 5.6L20 8v11.5" stroke="#4285F4" stroke-width="1.6" stroke-opacity="0.7"/></svg>`,
  'Google Drive': `<svg viewBox="0 0 24 24" fill="none"><path d="M8.5 3.5h7l6 10.5h-7L8.5 3.5Z" fill="#FFBA00"/><path d="M2.5 14l3.5 6h12l3.5-6h-19Z" fill="#2684FC"/><path d="M8.5 3.5L2.5 14l3.5 6 6-10.5-3.5-6Z" fill="#00AC47"/></svg>`,
  'Google Calendar': `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="3" fill="#4285F4"/><rect x="6" y="7" width="12" height="11" rx="1" fill="#fff"/><text x="12" y="15.5" text-anchor="middle" font-family="Inter,sans-serif" font-size="8.5" font-weight="700" fill="#1A73E8">30</text></svg>`,
  'Google Sheets': `<svg viewBox="0 0 24 24" fill="none"><rect x="4" y="2" width="16" height="20" rx="2.5" fill="#0F9D58"/><path d="M7.5 10h9M7.5 13.5h9M7.5 17h9M11.5 10v7" stroke="#fff" stroke-width="1.5"/></svg>`,
  Notion: `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="2.5" stroke="#fff" stroke-width="1.8"/><path d="M8 16.5V7.8l7.2 8.7V7.8" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  YouTube: `<svg viewBox="0 0 24 24" fill="none"><rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0000"/><path d="M10 9l5.5 3-5.5 3V9Z" fill="#fff"/></svg>`,
  HubSpot: `<svg viewBox="0 0 24 24" fill="none"><circle cx="15" cy="12" r="4" stroke="#FF7A59" stroke-width="2.2"/><circle cx="7" cy="12" r="2.2" fill="#FF7A59"/><circle cx="15" cy="5" r="2" fill="#FF7A59"/><circle cx="15" cy="19" r="2" fill="#FF7A59"/><path d="M9.2 12h1.8M15 7v1M15 16v1" stroke="#FF7A59" stroke-width="2"/></svg>`,
  X: `<svg viewBox="0 0 24 24" fill="#ffffff"><path d="M18.2 3H21l-6.4 7.3L22 21h-5.8l-4.5-6-5.2 6H3.7l6.8-7.8L2.5 3h5.9l4.1 5.4L18.2 3Zm-1 16h1.6L7.4 4.8H5.7L17.2 19Z"/></svg>`,
  Sentry: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5L21 19H16.5L12 11.2 9.7 15.2h2.8L14 19H3L12 3.5Z" fill="#A855F7"/></svg>`,
  TikTok: `<svg viewBox="0 0 24 24" fill="none"><path d="M14 4v10.5a3.5 3.5 0 1 1-2.6-3.4V8.3A6.2 6.2 0 1 0 16.5 14.5V8.6c1.1.8 2.4 1.3 3.8 1.3V7.2c-2 0-3.8-1.4-4.2-3.2H14Z" fill="#fff"/></svg>`,
  'E2B Sandbox': `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="16" stroke="#2373F4" stroke-width="1.8"/><path d="M7.5 10l3 2.5-3 2.5M12.5 15h4" stroke="#F2F7A0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

export function toolIcon(name) {
  return TOOL_ICONS[name] || `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" fill="#2373F4"/></svg>`;
}

export function execEmblem(type) {
  if (type === 'cto') {
    return `<svg width="34" height="34" viewBox="0 0 34 34" fill="none">
      <rect x="2" y="2" width="30" height="30" stroke="#2373F4" stroke-width="1.5"/>
      <path d="M10 13l5 4-5 4" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="17" y1="21" x2="24" y2="21" stroke="#F2F7A0" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }
  if (type === 'cmo') {
    return `<svg width="34" height="34" viewBox="0 0 34 34" fill="none">
      <polygon points="17,3 31,17 17,31 3,17" stroke="#2373F4" stroke-width="1.5"/>
      <circle cx="17" cy="17" r="6" stroke="#F2F7A0" stroke-width="1.8"/>
      <circle cx="17" cy="17" r="2.2" fill="#ffffff"/>
    </svg>`;
  }
  if (type === 'cfo') {
    return `<svg width="34" height="34" viewBox="0 0 34 34" fill="none">
      <rect x="2" y="2" width="30" height="30" stroke="#2373F4" stroke-width="1.5"/>
      <path d="M7 23L13 17L18 20L27 10" stroke="#4ADE80" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="27" cy="10" r="2.2" fill="#F2F7A0"/>
    </svg>`;
  }
  return `<svg width="34" height="34" viewBox="0 0 34 34" fill="none">
    <circle cx="17" cy="17" r="14" stroke="#2373F4" stroke-width="1.5" stroke-dasharray="4 3"/>
    <circle cx="17" cy="17" r="7" stroke="#ffffff" stroke-width="1.6"/>
    <circle cx="17" cy="17" r="2.5" fill="#F2F7A0"/>
  </svg>`;
}
