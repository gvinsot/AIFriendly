import type { Metadata } from "next";
import { IBM_Plex_Mono, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@/components/Analytics";
import { I18nProvider } from "@/lib/i18n/context";
import "./globals.css";

// Hacker theme: monospace body text, JetBrains Mono for headings & code.
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "AI Friendly — Check if your site is AI-readable",
  description:
    "Analyze any URL to see if it's optimized for AI engines and assistants (ChatGPT, etc.). Score, recommendations and AI preview.",
  openGraph: {
    title: "AI Friendly — Check if your site is AI-readable",
    description:
      "Analyze any URL to see if it's optimized for AI engines and assistants (ChatGPT, etc.). Score, recommendations and AI preview.",
    type: "website",
    url: "https://aifriendly.eu",
    siteName: "AI Friendly",
    locale: "en_US",
    images: [
      {
        url: "https://aifriendly.eu/og-image.png",
        width: 1200,
        height: 630,
        alt: "AI Friendly - Analyze your site's AI readability",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Friendly — Check if your site is AI-readable",
    description:
      "Analyze any URL to see if it's optimized for AI engines and assistants.",
    images: ["https://aifriendly.eu/og-image.png"],
  },
  alternates: {
    canonical: "https://aifriendly.eu",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`scroll-smooth ${plexMono.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased min-h-screen bg-luxe-bg text-luxe-fg">
        <I18nProvider>
          {children}
        </I18nProvider>

        <Analytics />
      </body>
    </html>
  );
}
