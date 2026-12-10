import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { APP_FULL_NAME, APP_NAME } from "@/lib/config";

// Fonts are bundled with the Hub (no requests to Google), see src/app/fonts.
const body = localFont({
  src: [{ path: "./fonts/DMSans-Variable.ttf", weight: "100 1000", style: "normal" }],
  variable: "--font-body",
  display: "swap",
});
const display = localFont({
  src: [
    { path: "./fonts/CrimsonText-Regular.ttf", weight: "400", style: "normal" },
    { path: "./fonts/CrimsonText-Italic.ttf", weight: "400", style: "italic" },
    { path: "./fonts/CrimsonText-SemiBold.ttf", weight: "600", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: APP_FULL_NAME, template: `%s · ${APP_FULL_NAME}` },
  description: "Private personal, records and finance manager.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f1e9e4" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1816" },
  ],
};

// Applies the saved theme before the page paints, so there's no flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d)}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
