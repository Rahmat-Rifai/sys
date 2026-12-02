export const MAX_IMAGES = 4;
export const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
export const MAX_SOURCE_PIXELS = 24_000_000;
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

function normalizeHostname(hostname) {
  return String(hostname || "").toLowerCase().replace(/\.+$/, "");
}

function parseIpv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4) {
    return null;
  }
  const nums = parts.map((part) => (/^\d{1,3}$/.test(part) ? Number(part) : NaN));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return nums;
}

function isPrivateIpv4(nums) {
  if (!Array.isArray(nums) || nums.length !== 4) {
    return false;
  }
  const [a, b] = nums;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

function parseIpv6(host) {
  const source = host.replace(/^\[|\]$/g, "");
  if (!source.includes(":")) {
    return null;
  }
  const halves = source.split("::");
  if (halves.length > 2) {
    return null;
  }
  let groups;
  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(":") : [];
    const right = halves[1] ? halves[1].split(":") : [];
    const missing = 8 - left.length - right.length;
    if (missing < 0) {
      return null;
    }
    groups = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    groups = source.split(":");
  }
  if (groups.length !== 8) {
    return null;
  }
  const nums = groups.map((group) =>
    /^[0-9a-f]{1,4}$/i.test(group) ? parseInt(group, 16) : NaN
  );
  if (nums.some((n) => !Number.isInteger(n))) {
    return null;
  }
  return nums;
}

function isPrivateIpv6(nums) {
  if (!Array.isArray(nums) || nums.length !== 8) {
    return false;
  }
  if (nums.every((n) => n === 0)) {
    return true;
  }
  if (nums.slice(0, 7).every((n) => n === 0) && nums[7] === 1) {
    return true;
  }
  const first = nums[0];
  if ((first & 0xfe00) === 0xfc00) {
    return true;
  }
  if ((first & 0xffc0) === 0xfe80) {
    return true;
  }
  const mapped = nums.slice(0, 5).every((n) => n === 0) && nums[5] === 0xffff;
  const compatible = nums.slice(0, 6).every((n) => n === 0);
  if (mapped || compatible) {
    const ipv4 = [
      (nums[6] >> 8) & 0xff,
      nums[6] & 0xff,
      (nums[7] >> 8) & 0xff,
      nums[7] & 0xff,
    ];
    if (isPrivateIpv4(ipv4)) {
      return true;
    }
  }
  return false;
}

function hasPrivateIpv4Labels(host) {
  const labels = host.split(".");
  for (const label of labels) {
    if (/^\d{1,3}(?:-\d{1,3}){3}$/.test(label)) {
      const nums = label.split("-").map(Number);
      if (nums.every((n) => n >= 0 && n <= 255) && isPrivateIpv4(nums)) {
        return true;
      }
    }
  }
  for (let i = 0; i <= labels.length - 4; i += 1) {
    const candidate = labels.slice(i, i + 4);
    if (candidate.every((label) => /^\d{1,3}$/.test(label))) {
      const nums = candidate.map(Number);
      if (nums.every((n) => n >= 0 && n <= 255) && isPrivateIpv4(nums)) {
        return true;
      }
    }
  }
  return false;
}

function isPrivateHost(hostname) {
  const host = normalizeHostname(hostname);
  if (!host) {
    return false;
  }
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return true;
  }
  if (host.startsWith("[") || host.includes(":")) {
    const ipv6 = parseIpv6(host);
    return ipv6 ? isPrivateIpv6(ipv6) : false;
  }
  const ipv4 = parseIpv4(host);
  if (ipv4) {
    return isPrivateIpv4(ipv4);
  }
  if (!host.includes(".")) {
    return true;
  }
  return hasPrivateIpv4Labels(host);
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
    const pixels = Number(candidate.width) * Number(candidate.height);
    if (!Number.isFinite(pixels) || pixels > MAX_SOURCE_PIXELS) {
      failed += 1;
      continue;
    }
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
        redirect: "error",
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!response || !response.ok) {
        throw new Error("Gagal mengambil gambar.");
      }
      const headerType = String(response.headers?.get?.("content-type") || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      if (headerType && !headerType.startsWith("image/")) {
        throw new Error("Bukan gambar.");
      }
      const contentLength = Number(response.headers?.get?.("content-length"));
      if (Number.isFinite(contentLength) && contentLength > MAX_SOURCE_BYTES) {
        throw new Error("Ukuran gambar terlalu besar.");
      }
      const blob = await response.blob();
      if (!blob) {
        throw new Error("Gambar kosong.");
      }
      const sourceType = String(blob.type || headerType || "")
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
      if (
        !bitmap ||
        !Number.isFinite(Number(bitmap.width)) ||
        !Number.isFinite(Number(bitmap.height)) ||
        Number(bitmap.width) * Number(bitmap.height) > MAX_SOURCE_PIXELS
      ) {
        throw new Error("Gambar terlalu besar untuk diproses.");
      }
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
