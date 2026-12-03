import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const LOGO_URL =
  "https://res.cloudinary.com/dsaqsxtup/image/upload/v1796162934/lloura_logo_blue_white_wzxwpq.png";

export const metadata: Metadata = {
  title: "Lloura — AI Marketing & Sales Operating Platform",
  description: "AI-powered Marketing Studio, Customer Acquisition, and Sales Conversion platform for growing businesses — with human-in-the-loop control.",
  keywords: ["Lloura", "AI marketing", "AI sales", "SMB automation", "lead generation", "sales pipeline", "content studio"],
  icons: {
    icon: LOGO_URL,
    shortcut: LOGO_URL,
    apple: LOGO_URL,
  },
  openGraph: {
    title: "Lloura — AI Marketing & Sales Operating Platform",
    description: "Attract more customers, convert more opportunities, and grow revenue with less manual work.",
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
