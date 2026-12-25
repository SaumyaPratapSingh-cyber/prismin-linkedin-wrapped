import { UNIVERSE_THEMES } from "@/lib/themes";
import type { WrappedExperience } from "@/types/wrapped";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildAnimatedReadmeSvg(exp: WrappedExperience): string {
  const { analytics, narrative, themeId } = exp;
  const theme = UNIVERSE_THEMES[themeId];
  const topTopics = analytics.nlp.topicMetrics.slice(0, 3).map((t) => t.topic);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="300" viewBox="0 0 840 300" role="img" aria-label="${escXml(analytics.profile.name)} 2026 LinkedIn Wrapped">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.pdfBgHex}" />
      <stop offset="100%" stop-color="${theme.pdfCardHex}" />
    </linearGradient>
    <linearGradient id="shimmer" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${theme.pdfAccentHex}" stop-opacity="0.15" />
      <stop offset="50%" stop-color="${theme.pdfAccentHex}" stop-opacity="0.7" />
      <stop offset="100%" stop-color="${theme.pdfAccentHex}" stop-opacity="0.15" />
      <animateTransform attributeName="gradientTransform" type="translate" from="-1 0" to="1 0" dur="3.5s" repeatCount="indefinite" />
    </linearGradient>
  </defs>
  <rect width="840" height="300" rx="24" fill="url(#bgGrad)" stroke="url(#shimmer)" stroke-width="3" />
  <circle cx="780" cy="48" r="6" fill="${theme.pdfAccentHex}">
    <animate attributeName="opacity" values="1;0.3;1" dur="2s" repeatCount="indefinite" />
  </circle>

  <text x="36" y="48" fill="${theme.pdfAccentHex}" font-family="Inter,Segoe UI,sans-serif" font-size="13" font-weight="700" letter-spacing="2">LINKEDIN WRAPPED ${analytics.year} // ${escXml(narrative.archetype.rarity.toUpperCase())}</text>
  <text x="36" y="88" fill="${theme.pdfTextHex}" font-family="Inter,Segoe UI,sans-serif" font-size="30" font-weight="800">${escXml(analytics.profile.name)}</text>
  <text x="36" y="116" fill="${theme.pdfMutedHex}" font-family="Inter,Segoe UI,sans-serif" font-size="15">${escXml(narrative.archetype.title)} · ${escXml(narrative.archetype.careerArcHeadline)}</text>

  <g transform="translate(36, 146)">
    <rect width="175" height="92" rx="14" fill="${theme.pdfBgHex}" opacity="0.65" stroke="${theme.pdfAccentHex}" stroke-opacity="0.35" />
    <text x="18" y="44" fill="${theme.pdfAccentHex}" font-family="Inter,Segoe UI,sans-serif" font-size="30" font-weight="800">${analytics.totals.posts}</text>
    <text x="18" y="70" fill="${theme.pdfMutedHex}" font-family="Inter,Segoe UI,sans-serif" font-size="13" font-weight="600">2026 Posts</text>
  </g>
  <g transform="translate(228, 146)">
    <rect width="175" height="92" rx="14" fill="${theme.pdfBgHex}" opacity="0.65" stroke="${theme.pdfAccentHex}" stroke-opacity="0.35" />
    <text x="18" y="44" fill="${theme.pdfAccentHex}" font-family="Inter,Segoe UI,sans-serif" font-size="30" font-weight="800">${analytics.totals.reactionsReceived.toLocaleString()}</text>
    <text x="18" y="70" fill="${theme.pdfMutedHex}" font-family="Inter,Segoe UI,sans-serif" font-size="13" font-weight="600">Reactions</text>
  </g>
  <g transform="translate(420, 146)">
    <rect width="175" height="92" rx="14" fill="${theme.pdfBgHex}" opacity="0.65" stroke="${theme.pdfAccentHex}" stroke-opacity="0.35" />
    <text x="18" y="44" fill="${theme.pdfAccentHex}" font-family="Inter,Segoe UI,sans-serif" font-size="30" font-weight="800">${analytics.breakout.multiplier}x</text>
    <text x="18" y="70" fill="${theme.pdfMutedHex}" font-family="Inter,Segoe UI,sans-serif" font-size="13" font-weight="600">Breakout Peak</text>
  </g>
  <g transform="translate(612, 146)">
    <rect width="192" height="92" rx="14" fill="${theme.pdfBgHex}" opacity="0.65" stroke="${theme.pdfAccentHex}" stroke-opacity="0.35" />
    <text x="18" y="44" fill="${theme.pdfAccentHex}" font-family="Inter,Segoe UI,sans-serif" font-size="30" font-weight="800">${analytics.totals.commentsGiven + analytics.unseenInbox.totalDMs}</text>
    <text x="18" y="70" fill="${theme.pdfMutedHex}" font-family="Inter,Segoe UI,sans-serif" font-size="13" font-weight="600">Comments &amp; DMs</text>
  </g>

  <text x="36" y="274" fill="${theme.pdfMutedHex}" font-family="Inter,Segoe UI,sans-serif" font-size="13">Top Topics: ${escXml(topTopics.join("  •  ") || "Building in Public")}  |  Signature Word: #${escXml(analytics.nlp.signatureWord.text)}</text>
</svg>`;
}
