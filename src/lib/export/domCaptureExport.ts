import { toPng } from "html-to-image";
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
      // Continue even if font readiness rejects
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
        window.setTimeout(resolve, 4000);
      });
    })
  );

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function loadDecodedImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode captured card image"));
    img.src = dataUrl;
  });
}

/** Captures an exact live DOM Bento slide node at 2x Retina fidelity. */
export async function captureDomCardAsPng(node: HTMLElement): Promise<CapturedCardImage> {
  await waitForNodeImagesAndFonts(node);

  const dataUrl = await toPng(node, {
    pixelRatio: 2,
    waitForFonts: true,
    cacheBust: false,
    skipAutoScale: true,
  });

  const bytes = dataUrlToUint8Array(dataUrl);
  const decoded = await loadDecodedImage(dataUrl);
  return {
    dataUrl,
    bytes,
    width: decoded.naturalWidth || node.offsetWidth * 2,
    height: decoded.naturalHeight || node.offsetHeight * 2,
  };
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
 * Captures all 5 displayed Bento Cards as high-res PNG images and embeds each
 * edge-to-edge as its own full page inside a multi-page Image PDF.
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

/** Stitches all 5 captured Bento PNGs vertically into one tall showcase PNG. */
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
