import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const LOGO_URL =
  "https://res.cloudinary.com/dsaqsxtup/image/upload/v1796162934/lloura_logo_blue_white_wzxwpq.png";

export const metadata: Metadata = {
  title: "Lloura — AI Workforce Operating System",
  description: "Create AI employees, connect their tools, and let Loura coordinate your company intelligence. Lloura is the operating system for AI employees.",
  keywords: ["Lloura", "Loura", "AI employees", "AI team", "AI company", "workflow automation", "AI agents"],
  icons: {
    icon: LOGO_URL,
    shortcut: LOGO_URL,
    apple: LOGO_URL,
  },
  openGraph: {
    title: "Lloura — AI Workforce Operating System",
    description: "Build a digital team with Loura central intelligence, roles, memory, permissions, and real application access.",
    type: "website",
    images: [LOGO_URL],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`} suppressHydrationWarning>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
