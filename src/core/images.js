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
