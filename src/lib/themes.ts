import type { ThemeId } from "@/types/wrapped";

export interface UniverseTheme {
  id: ThemeId;
  name: string;
  tagline: string;
  pageBg: string;
  backdropStyle: string;
  cardBg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentLight: string;
  accentSoft: string;
  accentContrast: string;
  badgeBg: string;
  isDark: boolean;
  pdfBgHex: string;
  pdfCardHex: string;
  pdfAccentHex: string;
  pdfTextHex: string;
  pdfMutedHex: string;
}

export const UNIVERSE_THEMES: Record<ThemeId, UniverseTheme> = {
  cobalt: {
    id: "cobalt",
    name: "Sky Azure",
    tagline: "Signature bright sky pop + crisp ice card",
    pageBg: "bg-[#00b4ff] text-slate-950",
    backdropStyle: "#00b4ff",
    cardBg: "bg-[#eef9ff]",
    surface: "bg-[#eef9ff]",
    surfaceAlt: "bg-[#d8f1ff]",
    border: "border-slate-950",
    textPrimary: "text-slate-950",
    textSecondary: "text-slate-600",
    accent: "#00a8f3",
    accentLight: "#99e2ff",
    accentSoft: "#d7f2ff",
    accentContrast: "#090d16",
    badgeBg: "bg-[#00a8f3] text-slate-950 border-slate-950",
    isDark: false,
    pdfBgHex: "#00b4ff",
    pdfCardHex: "#eef9ff",
    pdfAccentHex: "#0284c7",
    pdfTextHex: "#0f172a",
    pdfMutedHex: "#475569",
  },
  midnight: {
    id: "midnight",
    name: "Sunshine Gold",
    tagline: "Warm amber-gold + crisp cream stationery",
    pageBg: "bg-[#fbbf24] text-slate-950",
    backdropStyle: "#fbbf24",
    cardBg: "bg-[#fffdf4]",
    surface: "bg-[#fffdf4]",
    surfaceAlt: "bg-[#fef3c7]",
    border: "border-slate-950",
    textPrimary: "text-slate-950",
    textSecondary: "text-stone-600",
    accent: "#f59e0b",
    accentLight: "#fde68a",
    accentSoft: "#fef3c7",
    accentContrast: "#090d16",
    badgeBg: "bg-amber-400 text-slate-950 border-slate-950",
    isDark: false,
    pdfBgHex: "#fbbf24",
    pdfCardHex: "#fffdf4",
    pdfAccentHex: "#d97706",
    pdfTextHex: "#1c1917",
    pdfMutedHex: "#57534e",
  },
  ivory: {
    id: "ivory",
    name: "Mint Studio",
    tagline: "Fresh emerald-mint + crisp ivory card",
    pageBg: "bg-[#10b981] text-slate-950",
    backdropStyle: "#10b981",
    cardBg: "bg-[#f2fdf8]",
    surface: "bg-[#f2fdf8]",
    surfaceAlt: "bg-[#d1fae5]",
    border: "border-slate-950",
    textPrimary: "text-slate-950",
    textSecondary: "text-emerald-950/70",
    accent: "#10b981",
    accentLight: "#a7f3d0",
    accentSoft: "#d1fae5",
    accentContrast: "#052e16",
    badgeBg: "bg-emerald-400 text-slate-950 border-slate-950",
    isDark: false,
    pdfBgHex: "#10b981",
    pdfCardHex: "#f2fdf8",
    pdfAccentHex: "#059669",
    pdfTextHex: "#064e3b",
    pdfMutedHex: "#374151",
  },
  cyber: {
    id: "cyber",
    name: "Coral Berry",
    tagline: "Vibrant coral-rose + blush editorial card",
    pageBg: "bg-[#fb7185] text-slate-950",
    backdropStyle: "#fb7185",
    cardBg: "bg-[#fff6f8]",
    surface: "bg-[#fff6f8]",
    surfaceAlt: "bg-[#ffe4e9]",
    border: "border-slate-950",
    textPrimary: "text-slate-950",
    textSecondary: "text-rose-950/70",
    accent: "#f43f5e",
    accentLight: "#fecdd3",
    accentSoft: "#ffe4e9",
    accentContrast: "#ffffff",
    badgeBg: "bg-rose-400 text-white border-slate-950",
    isDark: false,
    pdfBgHex: "#fb7185",
    pdfCardHex: "#fff6f8",
    pdfAccentHex: "#e11d48",
    pdfTextHex: "#0f172a",
    pdfMutedHex: "#475569",
  },
};
