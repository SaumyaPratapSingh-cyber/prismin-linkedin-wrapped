export interface BentoSlidePalette {
  index: number;
  code: string;
  title: string;
  subtitle: string;
  backdropBg: string;
  cardBg: string;
  tileBg: string;
  accentHex: string;
  accentSoft: string;
  accentText: string;
  textPrimary: string;
  textMuted: string;
  borderHex: string;
  isDark: boolean;
}

export const BENTO_SLIDE_PALETTES: BentoSlidePalette[] = [
  {
    index: 0,
    code: "01 / 05",
    title: "Identity & Year Totals",
    subtitle: "Your live portrait, voice & verified 2026 reach",
    backdropBg: "linear-gradient(145deg, #fff0e5 0%, #ffe0cf 50%, #ffedd5 100%)",
    cardBg: "rgba(255, 255, 255, 0.94)",
    tileBg: "#fff7ed",
    accentHex: "#ff5c39",
    accentSoft: "#ffedd5",
    accentText: "#ffffff",
    textPrimary: "#18181b",
    textMuted: "#52525b",
    borderHex: "rgba(255, 92, 57, 0.28)",
    isDark: false,
  },
  {
    index: 1,
    code: "02 / 05",
    title: "Top Posts & Breakthrough",
    subtitle: "Standout posts, real reactions & viral velocity",
    backdropBg: "linear-gradient(145deg, #e0ecff 0%, #dbeafe 50%, #e0e7ff 100%)",
    cardBg: "rgba(255, 255, 255, 0.94)",
    tileBg: "#eff6ff",
    accentHex: "#2563eb",
    accentSoft: "#dbeafe",
    accentText: "#ffffff",
    textPrimary: "#0f172a",
    textMuted: "#475569",
    borderHex: "rgba(37, 99, 235, 0.28)",
    isDark: false,
  },
  {
    index: 2,
    code: "03 / 05",
    title: "Craft & Signature Voice",
    subtitle: "Writing age, vocabulary starburst & topics",
    backdropBg: "linear-gradient(145deg, #fef3c7 0%, #fde68a 48%, #fffbeb 100%)",
    cardBg: "rgba(255, 254, 249, 0.95)",
    tileBg: "#fef9c3",
    accentHex: "#d97706",
    accentSoft: "#fef3c7",
    accentText: "#ffffff",
    textPrimary: "#1c1917",
    textMuted: "#57534e",
    borderHex: "rgba(217, 119, 6, 0.3)",
    isDark: false,
  },
  {
    index: 3,
    code: "04 / 05",
    title: "Posting Rhythm & Format ROI",
    subtitle: "Peak weekday, 12-month pulse & media mix",
    backdropBg: "linear-gradient(145deg, #d1fae5 0%, #cffafe 52%, #ecfdf5 100%)",
    cardBg: "rgba(255, 255, 255, 0.94)",
    tileBg: "#ecfdf5",
    accentHex: "#059669",
    accentSoft: "#d1fae5",
    accentText: "#ffffff",
    textPrimary: "#064e3b",
    textMuted: "#334155",
    borderHex: "rgba(5, 150, 105, 0.28)",
    isDark: false,
  },
  {
    index: 4,
    code: "05 / 05",
    title: "Orbit, Wins & 2027 Capsule",
    subtitle: "Connections, 2026 milestones & your letter",
    backdropBg: "linear-gradient(145deg, #111328 0%, #241738 55%, #0f172a 100%)",
    cardBg: "rgba(24, 20, 42, 0.94)",
    tileBg: "rgba(42, 32, 68, 0.85)",
    accentHex: "#fbbf24",
    accentSoft: "rgba(251, 191, 36, 0.18)",
    accentText: "#18121e",
    textPrimary: "#faf5ff",
    textMuted: "#cbd5e1",
    borderHex: "rgba(251, 191, 36, 0.34)",
    isDark: true,
  },
];
