export interface BentoSlidePalette {
  index: number;
  code: string;
  title: string;
  subtitle: string;
  heroEmoji: string;
  artImageSrc: string;
  patternClass: string;
  backdropBg: string;
  cardBg: string;
  tileBg: string;
  accentHex: string;
  secondaryHex: string;
  borderGradient: string;
  glowColor: string;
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
    subtitle: "Your live portrait, signature voice & verified reach",
    heroEmoji: "🧬",
    artImageSrc: "/images/art-identity-3d.jpg",
    patternClass: "pattern-confetti-grid",
    backdropBg: "linear-gradient(135deg, #ffe8d9 0%, #ffd8c4 48%, #ffedd5 100%)",
    cardBg: "rgba(255, 255, 255, 0.94)",
    tileBg: "#fff5ee",
    accentHex: "#ff5c39",
    secondaryHex: "#ec4899",
    borderGradient: "linear-gradient(135deg, #ff5c39 0%, #fb7185 52%, #f59e0b 100%)",
    glowColor: "rgba(255, 92, 57, 0.28)",
    accentSoft: "#ffedd5",
    accentText: "#ffffff",
    textPrimary: "#18181b",
    textMuted: "#52525b",
    borderHex: "rgba(255, 92, 57, 0.34)",
    isDark: false,
  },
  {
    index: 1,
    code: "02 / 05",
    title: "Top Posts & Breakthrough",
    subtitle: "Standout posts, breakout velocity & real engagement",
    heroEmoji: "🚀",
    artImageSrc: "/images/art-trophy-3d.jpg",
    patternClass: "pattern-isometric-grid",
    backdropBg: "linear-gradient(135deg, #dbeafe 0%, #e0e7ff 50%, #cffafe 100%)",
    cardBg: "rgba(255, 255, 255, 0.94)",
    tileBg: "#eff6ff",
    accentHex: "#2563eb",
    secondaryHex: "#06b6d4",
    borderGradient: "linear-gradient(135deg, #2563eb 0%, #06b6d4 52%, #8b5cf6 100%)",
    glowColor: "rgba(37, 99, 235, 0.26)",
    accentSoft: "#dbeafe",
    accentText: "#ffffff",
    textPrimary: "#0f172a",
    textMuted: "#475569",
    borderHex: "rgba(37, 99, 235, 0.34)",
    isDark: false,
  },
  {
    index: 2,
    code: "03 / 05",
    title: "Craft & Signature Voice",
    subtitle: "Writing age, vocabulary starburst & topic mix",
    heroEmoji: "✍️",
    artImageSrc: "/images/art-craft-3d.jpg",
    patternClass: "pattern-crosshatch-craft",
    backdropBg: "linear-gradient(135deg, #fef3c7 0%, #fde68a 52%, #ffedd5 100%)",
    cardBg: "rgba(255, 254, 249, 0.95)",
    tileBg: "#fef9e3",
    accentHex: "#d97706",
    secondaryHex: "#ff5c39",
    borderGradient: "linear-gradient(135deg, #f59e0b 0%, #ff5c39 50%, #eab308 100%)",
    glowColor: "rgba(217, 119, 6, 0.26)",
    accentSoft: "#fef3c7",
    accentText: "#ffffff",
    textPrimary: "#1c1917",
    textMuted: "#57534e",
    borderHex: "rgba(217, 119, 6, 0.34)",
    isDark: false,
  },
  {
    index: 3,
    code: "04 / 05",
    title: "Posting Rhythm & Format ROI",
    subtitle: "Peak weekday, 12-month heatmap & media split",
    heroEmoji: "⚡",
    artImageSrc: "/images/art-rhythm-3d.jpg",
    patternClass: "pattern-topographic-waves",
    backdropBg: "linear-gradient(135deg, #d1fae5 0%, #cffafe 52%, #ecfccb 100%)",
    cardBg: "rgba(255, 255, 255, 0.94)",
    tileBg: "#ecfdf5",
    accentHex: "#059669",
    secondaryHex: "#06b6d4",
    borderGradient: "linear-gradient(135deg, #10b981 0%, #06b6d4 52%, #84cc16 100%)",
    glowColor: "rgba(5, 150, 105, 0.26)",
    accentSoft: "#d1fae5",
    accentText: "#ffffff",
    textPrimary: "#064e3b",
    textMuted: "#334155",
    borderHex: "rgba(5, 150, 105, 0.34)",
    isDark: false,
  },
  {
    index: 4,
    code: "05 / 05",
    title: "Orbit, Wins & 2027 Capsule",
    subtitle: "Connections, 2026 milestones & your future letter",
    heroEmoji: "🪐",
    artImageSrc: "/images/art-orbit-3d.jpg",
    patternClass: "pattern-dark-constellation",
    backdropBg: "linear-gradient(135deg, #0d1025 0%, #24153e 54%, #111827 100%)",
    cardBg: "rgba(22, 18, 42, 0.94)",
    tileBg: "rgba(44, 34, 74, 0.86)",
    accentHex: "#fbbf24",
    secondaryHex: "#c084fc",
    borderGradient: "linear-gradient(135deg, #fbbf24 0%, #c084fc 52%, #38bdf8 100%)",
    glowColor: "rgba(251, 191, 36, 0.32)",
    accentSoft: "rgba(251, 191, 36, 0.18)",
    accentText: "#18121e",
    textPrimary: "#faf5ff",
    textMuted: "#cbd5e1",
    borderHex: "rgba(251, 191, 36, 0.38)",
    isDark: true,
  },
];
