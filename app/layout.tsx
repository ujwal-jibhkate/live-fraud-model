import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Fraud Model, Live in Your Browser: How Card Fraud Detection Works",
  description:
    "A teaching walkthrough of a production credit-card fraud-detection pipeline, powered by a real trained LightGBM model running live in your browser via ONNX + WebAssembly.",
};

/*
 * Runs before first paint to set the theme, avoiding a light/dark flash.
 * Reads a saved choice, falling back to the OS preference. Kept as a string so
 * it executes synchronously in <head> (Next inlines it).
 */
const themeInitScript = `
(function () {
  try {
    // Default to light; only honor an explicit saved choice from the toggle.
    // (We intentionally do NOT follow prefers-color-scheme.)
    var saved = localStorage.getItem('theme');
    document.documentElement.setAttribute('data-theme', saved === 'dark' ? 'dark' : 'light');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <body className="min-h-full">
        {/*
         * beforeInteractive runs before hydration/paint, so the theme is set with
         * no flash. Using next/script (rather than a raw <script> in <head>) is the
         * App Router-blessed way and avoids React's "script tag while rendering"
         * warning.
         */}
        <Script id="theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        {children}
      </body>
    </html>
  );
}
