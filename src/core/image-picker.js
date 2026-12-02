(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ABAI_IMAGE_PICKER = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const MAX_PAGE_IMAGES = 20;
  const MAX_CANDIDATE_DATA_URL_CHARS = 4_000_000;
  const MAX_DATA_URL_CHARS = 2_000_000;
  const MAX_LABEL_CHARS = 120;

  function isAllowedUrl(url) {
    if (typeof url !== "string" || url.length === 0) {
      return false;
    }
    if (/^data:image\//i.test(url)) {
      return url.length <= MAX_DATA_URL_CHARS;
    }
    return /^https?:\/\//i.test(url);
  }

  function selectPageImages(descriptors, max = MAX_PAGE_IMAGES) {
    const limit = Math.max(0, Math.trunc(Number(max) || 0));
    if (!Array.isArray(descriptors) || limit === 0) {
      return [];
    }

    const seen = new Set();
    const rows = [];
    descriptors.forEach((descriptor, index) => {
      if (!descriptor || typeof descriptor !== "object") {
        return;
      }
      if (!isAllowedUrl(descriptor.url) || seen.has(descriptor.url)) {
        return;
      }
      const width = Number(descriptor.naturalWidth);
      const height = Number(descriptor.naturalHeight);
      if (
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width < 100 ||
        height < 100 ||
        width * height < 20000
      ) {
        return;
      }
      if (descriptor.hidden) {
        return;
      }
      if (!(Number(descriptor.rectWidth) >= 80) || !(Number(descriptor.rectHeight) >= 80)) {
        return;
      }
      if (!descriptor.inMain && descriptor.inSection) {
        return;
      }
      seen.add(descriptor.url);
      rows.push({
        descriptor,
        index,
        width,
        height,
        inMain: descriptor.inMain === true,
      });
    });

    rows.sort((a, b) => {
      if (a.inMain !== b.inMain) {
        return a.inMain ? -1 : 1;
      }
      return a.index - b.index;
    });

    const selected = [];
    let totalChars = 0;
    for (const { descriptor, width, height, inMain } of rows) {
      if (selected.length >= limit) {
        break;
      }
      if (totalChars + descriptor.url.length > MAX_CANDIDATE_DATA_URL_CHARS) {
        continue;
      }
      totalChars += descriptor.url.length;
      selected.push({
        url: descriptor.url,
        label: String(descriptor.label || "").slice(0, MAX_LABEL_CHARS),
        width,
        height,
        inMain,
      });
    }

    return selected;
  }

  function imagesForRequest(includeImages, descriptorsOrProvider) {
    if (includeImages !== true) {
      return [];
    }
    const descriptors =
      typeof descriptorsOrProvider === "function" ? descriptorsOrProvider() : descriptorsOrProvider;
    return selectPageImages(descriptors);
  }

  function buildImageMeta(sourceMeta, candidateCount, imageCount, imageFailed) {
    const base = String(sourceMeta || "Sumber: Halaman web");
    const sent = Math.max(0, Math.trunc(Number(imageCount) || 0));
    const failed = Math.max(0, Math.trunc(Number(imageFailed) || 0));
    const candidates = Math.max(0, Math.trunc(Number(candidateCount) || 0));
    if (sent > 0) {
      return failed > 0
        ? `${base} + ${sent} gambar (${failed} gagal)`
        : `${base} + ${sent} gambar`;
    }
    return candidates > 0
      ? `${base} (gambar tidak tersedia)`
      : `${base} (tidak ada gambar)`;
  }

  return {
    MAX_PAGE_IMAGES,
    MAX_CANDIDATE_DATA_URL_CHARS,
    isAllowedUrl,
    selectPageImages,
    imagesForRequest,
    buildImageMeta,
  };
});
