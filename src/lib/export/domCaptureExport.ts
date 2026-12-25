import { toPng } from "html-to-image";
import html2canvas from "html2canvas-pro";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { BENTO_SLIDE_PALETTES } from "@/lib/slidePalettes";

export interface CapturedCardImage {
  dataUrl: string;
  bytes: Uint8Array;
  width: number;
  height: number;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] || "";
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function waitForNodeImagesAndFonts(node: HTMLElement): Promise<void> {
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue even if font readiness fails
    }
  }

  const imgs = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) {
        return typeof img.decode === "function"
          ? img.decode().catch(() => {})
          : Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        const done = () => {
          if (typeof img.decode === "function") {
            img.decode().then(resolve).catch(resolve);
          } else {
            resolve();
          }
        };
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
        window.setTimeout(resolve, 4500);
      });
    })
  );

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

/** Pre-inlines loaded images as Data URLs so SVG/canvas exporters never fail on network/CORS fetches. */
async function preInlineImages(node: HTMLElement): Promise<() => void> {
  const imgs = Array.from(node.querySelectorAll("img"));
  const restores: Array<{ img: HTMLImageElement; prevSrc: string }> = [];

  for (const img of imgs) {
    const src = img.getAttribute("src") || "";
    if (!src || src.startsWith("data:") || !img.complete || img.naturalWidth === 0) {
      continue;
    }
    try {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d");
      if (!ctx) continue;
      ctx.drawImage(img, 0, 0);
      const dataUrl = c.toDataURL("image/png");
      restores.push({ img, prevSrc: src });
      img.setAttribute("src", dataUrl);
    } catch {
      // Leave original src intact if canvas export cannot read it
    }
  }

  return () => {
    for (const r of restores) {
      r.img.setAttribute("src", r.prevSrc);
    }
  };
}

function loadDecodedImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode captured card image"));
    img.src = dataUrl;
  });
}

function isSameOriginStylesheet(sheet: { readonly href: string | null }): boolean {
  if (!sheet.href) return true;
  if (typeof window === "undefined") return true;
  return sheet.href.startsWith(window.location.origin);
}

/**
 * Captures the exact rendered live DOM Bento card at 2x Retina fidelity.
 * Cascades cleanly across:
 *   1) html-to-image (with same-origin fonts)
 *   2) html-to-image (skipFonts if Next font embed fails)
 *   3) html2canvas-pro (native Tailwind v4 oklch + Flexbox/Grid + SVG support)
 */
export async function captureDomCardAsPng(node: HTMLElement): Promise<CapturedCardImage> {
  await waitForNodeImagesAndFonts(node);
  const restoreImages = await preInlineImages(node);

  try {
    let dataUrl: string | null = null;

    try {
      dataUrl = await toPng(node, {
        pixelRatio: 2,
        waitForFonts: true,
        cacheBust: false,
        skipAutoScale: true,
        stylesheetFilter: isSameOriginStylesheet,
      });
    } catch (firstErr) {
      console.warn("[PrismIn Export] Full-font capture failed, retrying with skipFonts:", firstErr);
    }

    if (!dataUrl) {
      try {
        dataUrl = await toPng(node, {
          pixelRatio: 2,
          skipFonts: true,
          cacheBust: false,
          skipAutoScale: true,
        });
      } catch (secondErr) {
        console.warn("[PrismIn Export] SVG capture failed, switching to html2canvas-pro:", secondErr);
      }
    }

    if (!dataUrl) {
      const canvas = await html2canvas(node, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: null,
        logging: false,
      });
      dataUrl = canvas.toDataURL("image/png");
    }

    const bytes = dataUrlToUint8Array(dataUrl);
    const decoded = await loadDecodedImage(dataUrl);
    return {
      dataUrl,
      bytes,
      width: decoded.naturalWidth || node.offsetWidth * 2,
      height: decoded.naturalHeight || node.offsetHeight * 2,
    };
  } finally {
    restoreImages();
  }
}

/** Captures a single displayed Bento Card as a PNG Blob. */
export async function captureSingleCardPngBlob(node: HTMLElement): Promise<Blob> {
  const { bytes } = await captureDomCardAsPng(node);
  return new Blob([Uint8Array.from(bytes)], { type: "image/png" });
}

/** Captures all 5 displayed Bento Cards into one .ZIP archive. */
export async function buildExactBentoZipFromNodes(
  nodes: HTMLElement[],
  handle: string
): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder(`${handle}-bento-cards-2026`);
  if (!folder) throw new Error("Failed to initialize ZIP folder");

  for (let i = 0; i < nodes.length; i++) {
    const { bytes } = await captureDomCardAsPng(nodes[i]);
    const num = String(i + 1).padStart(2, "0");
    const slug = (BENTO_SLIDE_PALETTES[i]?.title || `card-${num}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    folder.file(`${num}-${slug}.png`, bytes);
  }

  return zip.generateAsync({ type: "blob" });
}

/**
 * Captures all 5 displayed Bento Cards in 16:9 widescreen format and embeds
 * each high-resolution image edge-to-edge on its own PDF page.
 */
export async function buildExactBentoImagePdfFromNodes(
  nodes: HTMLElement[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();

  for (let i = 0; i < nodes.length; i++) {
    const captured = await captureDomCardAsPng(nodes[i]);
    const embeddedPng = await doc.embedPng(captured.bytes);
    const page = doc.addPage([embeddedPng.width, embeddedPng.height]);
    page.drawImage(embeddedPng, {
      x: 0,
      y: 0,
      width: embeddedPng.width,
      height: embeddedPng.height,
    });
  }

  return doc.save();
}

/** Stitches all 5 captured Bento PNGs vertically into one showcase PNG. */
export async function buildExactMegaPosterFromNodes(nodes: HTMLElement[]): Promise<Blob> {
  const captures: { img: HTMLImageElement; w: number; h: number }[] = [];
  for (const node of nodes) {
    const cap = await captureDomCardAsPng(node);
    const img = await loadDecodedImage(cap.dataUrl);
    captures.push({ img, w: cap.width, h: cap.height });
  }

  const gap = 36;
  const pad = 48;
  const maxW = Math.max(...captures.map((c) => c.w), 1200);
  const totalH =
    pad * 2 +
    captures.reduce((sum, c) => sum + c.h, 0) +
    gap * Math.max(0, captures.length - 1);

  const canvas = document.createElement("canvas");
  canvas.width = maxW + pad * 2;
  canvas.height = totalH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.fillStyle = "#f8f6f1";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  let y = pad;
  for (const cap of captures) {
    const x = pad + Math.round((maxW - cap.w) / 2);
    ctx.drawImage(cap.img, x, y, cap.w, cap.h);
    y += cap.h + gap;
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Failed to render Mega-Poster PNG"));
      resolve(blob);
    }, "image/png");
  });
}
