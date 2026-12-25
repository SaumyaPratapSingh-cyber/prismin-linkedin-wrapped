import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  Instrument_Serif,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
});

const editorial = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-editorial",
  weight: "400",
  style: ["normal", "italic"],
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700", "800"],
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: "PrismIn — Your 2026 LinkedIn 4:3 Bento Wrapped Studio",
  description:
    "Paste any public LinkedIn profile URL to generate a 5-card 4:3 color-shifting Bento Wrapped with rich infographics, custom artwork, and instant .ZIP + PNG downloads.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${editorial.variable} ${sans.variable} ${mono.variable}`}
    >
      <body className="font-sans antialiased selection:bg-[#ff5c39] selection:text-white">
        {children}
      </body>
    </html>
  );
}
