export const MAX_IMAGES = 4;
export const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 350 * 1024;
export const MAX_PNG_BYTES = 400 * 1024;
export const MAX_TOTAL_DATA_URL_CHARS = 1_200_000;
export const MAX_DATA_URL_CHARS = 2_000_000;

const COMPRESSION_STEPS = Object.freeze([
  Object.freeze({ maxSide: 1280, quality: 0.82 }),
  Object.freeze({ maxSide: 1024, quality: 0.75 }),
  Object.freeze({ maxSide: 768, quality: 0.7 }),
]);

const ALLOWED_SCHEME = /^(https?:|data:image\/)/i;

export function fitWithin(width, height, maxSide) {
  const sourceWidth = Math.max(1, Number(width) || 1);
  const sourceHeight = Math.max(1, Number(height) || 1);
  const side = Math.max(sourceWidth, sourceHeight);
  const scale = Math.min(1, Math.max(0, Number(maxSide) || 0) / side);
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}

export function compressionSteps() {
  return COMPRESSION_STEPS.map((step) => ({ ...step }));
}

function isPrivateHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (!host) {
    return false;
  }
  if (host === "localhost" || host === "[::1]" || host === "::1" || host === "0.0.0.0") {
    return true;
  }
  if (host.endsWith(".local")) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    return true;
  }
  return false;
}

function isAllowedUrl(url) {
  if (typeof url !== "string" || !ALLOWED_SCHEME.test(url)) {
    return false;
  }
  if (/^data:/i.test(url)) {
    return url.length <= MAX_DATA_URL_CHARS;
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }
  return !isPrivateHost(parsed.hostname);
}

function isUsableSize(candidate) {
  const width = Number(candidate?.width);
  const height = Number(candidate?.height);
  return (
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width >= 100 &&
    height >= 100 &&
    width * height >= 20000
  );
}

export function selectCandidates(candidates, max = MAX_IMAGES) {
  const limit = Math.max(0, Math.trunc(Number(max) || 0));
  if (!Array.isArray(candidates) || limit === 0) {
    return [];
  }

  const seen = new Set();
  const rows = [];
  candidates.forEach((candidate, index) => {
    if (!candidate || typeof candidate !== "object") {
      return;
    }
    if (!isAllowedUrl(candidate.url) || !isUsableSize(candidate)) {
      return;
    }
    if (seen.has(candidate.url)) {
      return;
    }
    seen.add(candidate.url);
    rows.push({ candidate, index, inMain: candidate.inMain === true });
  });

  rows.sort((a, b) => {
    if (a.inMain !== b.inMain) {
      return a.inMain ? -1 : 1;
    }
    return a.index - b.index;
  });

  return rows.slice(0, limit).map((row) => row.candidate);
}

const PNG_AREA_LIMIT = 1_500_000;
const FETCH_TIMEOUT_MS = 10_000;

function renderBlob(bitmap, maxSide, OffscreenCanvasImpl, type, quality) {
  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
  const canvas = new OffscreenCanvasImpl(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  return canvas.convertToBlob({ type, quality });
}

async function compressBitmap(bitmap, sourceType, OffscreenCanvasImpl) {
  if (
    sourceType === "image/png" &&
    Number(bitmap.width) * Number(bitmap.height) <= PNG_AREA_LIMIT
  ) {
    const png = await renderBlob(bitmap, 1280, OffscreenCanvasImpl, "image/png");
    if (png.size <= MAX_PNG_BYTES) {
      return png;
    }
  }

  for (const step of compressionSteps()) {
    const jpeg = await renderBlob(
      bitmap,
      step.maxSide,
      OffscreenCanvasImpl,
      "image/jpeg",
      step.quality
    );
    if (jpeg.size <= MAX_IMAGE_BYTES) {
      return jpeg;
    }
  }
  return null;
}

async function blobToDataUrl(blob) {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return `data:${blob.type || "application/octet-stream"};base64,${btoa(binary)}`;
}

export async function prepareImages(candidates, deps = {}) {
  const fetchImpl = deps.fetchImpl || ((url, options) => fetch(url, options));
  const createImageBitmapImpl =
    deps.createImageBitmapImpl || ((blob) => createImageBitmap(blob));
  const OffscreenCanvasImpl = deps.OffscreenCanvasImpl || OffscreenCanvas;
  const toDataUrlImpl = deps.toDataUrlImpl || blobToDataUrl;
  const images = [];
  let failed = 0;
  let totalChars = 0;

  for (const candidate of selectCandidates(candidates)) {
    let bitmap = null;
    let timer = null;
    try {
      const controller =
        typeof AbortController === "function" ? new AbortController() : null;
      if (controller) {
        timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      }
      const response = await fetchImpl(candidate.url, {
        credentials: "include",
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!response || !response.ok) {
        throw new Error("Gagal mengambil gambar.");
      }
      const blob = await response.blob();
      if (!blob) {
        throw new Error("Gambar kosong.");
      }
      const sourceType = String(
        blob.type || response.headers?.get?.("content-type") || ""
      )
        .split(";")[0]
        .trim()
        .toLowerCase();
      if (!sourceType.startsWith("image/")) {
        throw new Error("Bukan gambar.");
      }
      if (!Number.isFinite(blob.size) || blob.size > MAX_SOURCE_BYTES) {
        throw new Error("Ukuran gambar terlalu besar.");
      }
      bitmap = await createImageBitmapImpl(blob);
      const compressed = await compressBitmap(bitmap, sourceType, OffscreenCanvasImpl);
      if (!compressed) {
        throw new Error("Gambar tetap terlalu besar setelah dikompres.");
      }
      const dataUrl = await toDataUrlImpl(compressed);
      if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
        throw new Error("Gambar gagal dikodekan.");
      }
      if (totalChars + dataUrl.length > MAX_TOTAL_DATA_URL_CHARS) {
        throw new Error("Total gambar melewati batas.");
      }
      totalChars += dataUrl.length;
      images.push({
        dataUrl,
        label: typeof candidate.label === "string" ? candidate.label : "",
      });
    } catch {
      failed += 1;
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
      if (bitmap && typeof bitmap.close === "function") {
        bitmap.close();
      }
    }
  }

  return { images, failed };
}
