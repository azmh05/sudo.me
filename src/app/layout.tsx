import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { APP_FULL_NAME, APP_NAME } from "@/lib/config";

// Inter is bundled with the Hub (no requests to Google), see src/app/fonts.
const body = localFont({
  src: [{ path: "./fonts/Inter-Variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-body",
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
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f11" },
  ],
};

// Applies the saved theme (dark, light or auto) and layout (Mac or Widgets) before the page paints,
// so there's no flash. Dark and Mac are the defaults. The "ui" cookie tells the server which layout to draw.
const themeScript = `(function(){try{var r=document.documentElement;var t=localStorage.getItem('theme');var d=t==='light'?false:t==='auto'?matchMedia('(prefers-color-scheme: dark)').matches:true;r.classList.toggle('dark',d);var u=localStorage.getItem('ui')==='widgets'?'widgets':'mac';r.dataset.ui=u;document.cookie='ui='+u+';path=/;max-age=31536000;samesite=lax'}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={body.variable} data-ui="mac" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
