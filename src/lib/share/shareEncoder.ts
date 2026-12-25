import type { ThemeId, WrappedExperience } from "@/types/wrapped";

export interface ShareSnapshotPayload {
  v: 1;
  exp: WrappedExperience;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Produces a lightweight URL-safe share snapshot (redacting DM names when privacyShield is enabled)
 * so share links work 100% statelessly on Vercel without requiring a database.
 */
export function encodeShareSnapshot(exp: WrappedExperience): string {
  const sanitized: WrappedExperience = structuredClone(exp);
  if (sanitized.privacyShield) {
    sanitized.analytics.unseenInbox.topContacts = sanitized.analytics.unseenInbox.topContacts.map((c) => ({
      ...c,
      name: c.alias,
    }));
    sanitized.analytics.commentDNA.mostCheeredPeople =
      sanitized.analytics.commentDNA.mostCheeredPeople.map((p) => ({ ...p, name: p.alias }));
    sanitized.analytics.commentDNA.hypeSquad =
      sanitized.analytics.commentDNA.hypeSquad.map((p) => ({ ...p, name: p.alias }));
  }
  // Trim full post bodies down to keep URL size compact
  sanitized.analytics.allPostsSorted = sanitized.analytics.allPostsSorted.slice(0, 12).map((p) => ({
    ...p,
    fullText: p.excerpt,
  }));

  const json = JSON.stringify({ v: 1, exp: sanitized } satisfies ShareSnapshotPayload);
  const bytes = new TextEncoder().encode(json);
  return toBase64Url(bytes);
}

export function decodeShareSnapshot(encoded: string): WrappedExperience | null {
  try {
    const bytes = fromBase64Url(encoded);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<ShareSnapshotPayload>;
    if (parsed?.v === 1 && parsed.exp?.analytics && parsed.exp?.narrative) {
      return {
        ...parsed.exp,
        themeId: (parsed.exp.themeId as ThemeId) || "midnight",
        privacyShield: Boolean(parsed.exp.privacyShield),
        sealedGoal2027: parsed.exp.sealedGoal2027 || "",
      };
    }
    return null;
  } catch {
    return null;
  }
}
