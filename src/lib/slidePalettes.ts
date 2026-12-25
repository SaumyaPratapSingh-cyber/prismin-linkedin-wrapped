export interface BentoSlidePalette {
  index: number;
  code: string;
  title: string;
  subtitle: string;
  heroEmoji: string;
  artImageSrc: string;
  backdropBg: string;
  cardBg: string;
  surfaceHighlight: string;
  tileBg: string;
  tileMutedBg: string;
  accentHex: string;
  secondaryHex: string;
  tertiaryHex: string;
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
    title: "Identity & Pulse",
    subtitle: "Your voice radar, reach totals & signature presence",
    heroEmoji: "🧬",
    artImageSrc: "/images/art-identity-3d.jpg",
    backdropBg:
      "radial-gradient(ellipse 80% 60% at 15% 15%, #ffd6c4 0%, transparent 65%), radial-gradient(ellipse 75% 60% at 85% 85%, #ffe2ec 0%, transparent 65%), #fff5ef",
    cardBg: "rgba(255, 255, 255, 0.94)",
    surfaceHighlight: "#fff7f3",
    tileBg: "#ffffff",
    tileMutedBg: "#fff5f0",
    accentHex: "#ff5c39",
    secondaryHex: "#f43f5e",
    tertiaryHex: "#f59e0b",
    borderGradient: "linear-gradient(135deg, #ff5c39 0%, #f43f5e 52%, #f59e0b 100%)",
    glowColor: "rgba(255, 92, 57, 0.24)",
    accentSoft: "#ffe8de",
    accentText: "#ffffff",
    textPrimary: "#111827",
    textMuted: "#4b5563",
    borderHex: "rgba(255, 92, 57, 0.22)",
    isDark: false,
  },
  {
    index: 1,
    code: "02 / 05",
    title: "Velocity & Podium",
    subtitle: "Interactive breakout curve & your standout posts",
    heroEmoji: "🚀",
    artImageSrc: "/images/art-trophy-3d.jpg",
    backdropBg:
      "radial-gradient(ellipse 80% 60% at 18% 12%, #dbeafe 0%, transparent 65%), radial-gradient(ellipse 75% 60% at 85% 88%, #cffafe 0%, transparent 65%), #eef4ff",
    cardBg: "rgba(255, 255, 255, 0.94)",
    surfaceHighlight: "#f5f9ff",
    tileBg: "#ffffff",
    tileMutedBg: "#eff6ff",
    accentHex: "#2563eb",
    secondaryHex: "#06b6d4",
    tertiaryHex: "#7c3aed",
    borderGradient: "linear-gradient(135deg, #2563eb 0%, #06b6d4 52%, #7c3aed 100%)",
    glowColor: "rgba(37, 99, 235, 0.24)",
    accentSoft: "#dbeafe",
    accentText: "#ffffff",
    textPrimary: "#0f172a",
    textMuted: "#475569",
    borderHex: "rgba(37, 99, 235, 0.22)",
    isDark: false,
  },
  {
    index: 2,
    code: "03 / 05",
    title: "Craft & Topic Brain",
    subtitle: "Writing age, signature vocabulary & topic depth",
    heroEmoji: "✍️",
    artImageSrc: "/images/art-craft-3d.jpg",
    backdropBg:
      "radial-gradient(ellipse 80% 60% at 20% 15%, #fef08a 0%, transparent 60%), radial-gradient(ellipse 75% 60% at 85% 85%, #fed7aa 0%, transparent 65%), #fffbeb",
    cardBg: "rgba(255, 254, 250, 0.95)",
    surfaceHighlight: "#fffdf4",
    tileBg: "#ffffff",
    tileMutedBg: "#fef9e7",
    accentHex: "#d97706",
    secondaryHex: "#ff5c39",
    tertiaryHex: "#eab308",
    borderGradient: "linear-gradient(135deg, #f59e0b 0%, #ff5c39 52%, #eab308 100%)",
    glowColor: "rgba(217, 119, 6, 0.24)",
    accentSoft: "#fef3c7",
    accentText: "#ffffff",
    textPrimary: "#1c1917",
    textMuted: "#57534e",
    borderHex: "rgba(217, 119, 6, 0.24)",
    isDark: false,
  },
  {
    index: 3,
    code: "04 / 05",
    title: "Cadence & Format ROI",
    subtitle: "True posting clock, format donut & 12-month heatmap",
    heroEmoji: "⚡",
    artImageSrc: "/images/art-rhythm-3d.jpg",
    backdropBg:
      "radial-gradient(ellipse 80% 60% at 15% 15%, #bbf7d0 0%, transparent 62%), radial-gradient(ellipse 75% 60% at 85% 85%, #bae6fd 0%, transparent 65%), #ecfdf5",
    cardBg: "rgba(255, 255, 255, 0.94)",
    surfaceHighlight: "#f3fcf8",
    tileBg: "#ffffff",
    tileMutedBg: "#ecfdf5",
    accentHex: "#059669",
    secondaryHex: "#0ea5e9",
    tertiaryHex: "#84cc16",
    borderGradient: "linear-gradient(135deg, #10b981 0%, #0ea5e9 52%, #84cc16 100%)",
    glowColor: "rgba(5, 150, 105, 0.24)",
    accentSoft: "#d1fae5",
    accentText: "#ffffff",
    textPrimary: "#064e3b",
    textMuted: "#334155",
    borderHex: "rgba(5, 150, 105, 0.22)",
    isDark: false,
  },
  {
    index: 4,
    code: "05 / 05",
    title: "Orbit & 2027 Capsule",
    subtitle: "Network rings, hook explorer & sealed future contract",
    heroEmoji: "🪐",
    artImageSrc: "/images/art-orbit-3d.jpg",
    backdropBg:
      "radial-gradient(ellipse 80% 60% at 15% 15%, rgba(168, 85, 247, 0.28) 0%, transparent 65%), radial-gradient(ellipse 75% 60% at 85% 85%, rgba(251, 191, 36, 0.18) 0%, transparent 65%), #090b16",
    cardBg: "rgba(16, 19, 34, 0.94)",
    surfaceHighlight: "rgba(28, 32, 56, 0.9)",
    tileBg: "rgba(26, 29, 50, 0.88)",
    tileMutedBg: "rgba(38, 40, 68, 0.86)",
    accentHex: "#fbbf24",
    secondaryHex: "#c084fc",
    tertiaryHex: "#38bdf8",
    borderGradient: "linear-gradient(135deg, #fbbf24 0%, #c084fc 52%, #38bdf8 100%)",
    glowColor: "rgba(251, 191, 36, 0.28)",
    accentSoft: "rgba(251, 191, 36, 0.16)",
    accentText: "#111318",
    textPrimary: "#f8fafc",
    textMuted: "#94a3b8",
    borderHex: "rgba(255, 255, 255, 0.12)",
    isDark: true,
  },
];
