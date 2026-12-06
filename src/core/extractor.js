import { DEFAULT_CONFIG } from "./config.js";

export const MAX_EXTRACTED_CHARS = 6000;

export function cleanExtractedText(rawText, maxChars = MAX_EXTRACTED_CHARS) {
  if (typeof rawText !== "string") {
    return "";
  }
  const rawLines = rawText.replace(/\u00A0/g, " ").split(/\r?\n/);
  const lines = [];
  let prev = "";

  for (const line of rawLines) {
    const collapsed = line.replace(/[ \t]+/g, " ").trim();
    if (!collapsed || collapsed === prev) {
      continue;
    }
    lines.push(collapsed);
    prev = collapsed;
  }

  const joined = lines.join("\n").trim();
  if (joined.length <= maxChars) {
    return joined;
  }

  const limit = Math.max(4, maxChars - 3);
  const spaceCut = joined.lastIndexOf(" ", limit);
  const newlineCut = joined.lastIndexOf("\n", limit);
  let cut = Math.max(spaceCut, newlineCut);
  if (cut < Math.floor(limit / 2)) {
    cut = limit;
  }
  return `${joined.slice(0, cut).trimEnd()}...`;
}

export function buildStudyMessages(
  config,
  extractedText,
  pageTitle = "",
  isSelection = false,
  images = [],
  contextText = ""
) {
  const systemPrompt =
    config && typeof config.systemPrompt === "string" && config.systemPrompt.trim().length > 0
      ? config.systemPrompt.trim()
      : DEFAULT_CONFIG.systemPrompt;

  const cleanTitle = typeof pageTitle === "string" ? pageTitle.trim() : "";
  const sourceLabel = isSelection ? "Teks yang dipilih dari halaman" : "Teks dari halaman web";
  const header = cleanTitle ? `${sourceLabel} ("${cleanTitle}"):` : `${sourceLabel}:`;
  const imageList = Array.isArray(images) ? images : [];
  const imageHint =
    imageList.length > 0
      ? "\n\nJika soal tidak terbaca pada teks, baca dan jawab soal langsung dari gambar berikut."
      : "";
  const cleanContext = typeof contextText === "string" ? contextText.trim() : "";
  const contextBlock = cleanContext ? `${cleanContext}\n\n` : "";
  const textContent = `${contextBlock}${header}\n\n${String(extractedText ?? "").trim()}${imageHint}`;
  const userContent =
    imageList.length === 0
      ? textContent
      : [
          { type: "text", text: textContent },
          ...imageList.flatMap((image, index) => [
            {
              type: "text",
              text: `Gambar ${index + 1}: ${image.label || `Gambar ${index + 1}`}`,
            },
            { type: "image_url", image_url: { url: image.dataUrl, detail: "high" } },
          ]),
        ];

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userContent },
  ];
}
