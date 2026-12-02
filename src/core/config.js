export const DEFAULT_CONFIG = Object.freeze({
  apiBaseUrl: "https://galore-crib-folk.ngrok-free.dev/v1",
  apiKey: "",
  model: "coa/deepseek-v4-1-flash-1017",
  visionModel: "coa/gpt-6-luna",
  reasoningEffort: "",
  systemPrompt:
    "Jawab sesingkat mungkin dan langsung ke inti. Jika pertanyaannya pilihan A atau B, cukup jawab A atau B. Jangan menambahkan penjelasan kecuali diminta.",
  showFloatingButton: true,
  buttonStyle: "visible",
  includeImages: false,
});

const VALID_EFFORTS = new Set(["", "low", "medium", "high"]);
const VALID_BUTTON_STYLES = new Set(["visible", "transparent"]);

export function normalizeConfig(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const rawUrl = input.apiBaseUrl !== undefined ? input.apiBaseUrl : DEFAULT_CONFIG.apiBaseUrl;
  const rawModel = input.model !== undefined ? input.model : DEFAULT_CONFIG.model;
  const rawVisionModel =
    input.visionModel !== undefined ? input.visionModel : DEFAULT_CONFIG.visionModel;
  const apiBaseUrl = String(rawUrl ?? "").trim().replace(/\/+$/, "");
  const apiKey = String(input.apiKey ?? "").trim();
  const model = String(rawModel ?? "").trim();
  const visionModel = String(rawVisionModel ?? "").trim();
  const rawEffort = String(input.reasoningEffort ?? "").trim().toLowerCase();
  const reasoningEffort = VALID_EFFORTS.has(rawEffort) ? rawEffort : "";
  const rawPrompt = String(input.systemPrompt ?? "").trim();
  const systemPrompt = rawPrompt.length > 0 ? rawPrompt : DEFAULT_CONFIG.systemPrompt;
  const showFloatingButton =
    typeof input.showFloatingButton === "boolean"
      ? input.showFloatingButton
      : DEFAULT_CONFIG.showFloatingButton;
  const rawButtonStyle = String(input.buttonStyle ?? "").trim().toLowerCase();
  const buttonStyle = VALID_BUTTON_STYLES.has(rawButtonStyle)
    ? rawButtonStyle
    : DEFAULT_CONFIG.buttonStyle;
  const includeImages =
    typeof input.includeImages === "boolean"
      ? input.includeImages
      : DEFAULT_CONFIG.includeImages;

  return {
    apiBaseUrl,
    apiKey,
    model,
    visionModel,
    reasoningEffort,
    systemPrompt,
    showFloatingButton,
    buttonStyle,
    includeImages,
  };
}

export function mergeConfig(storedConfig, overrides) {
  const base = storedConfig && typeof storedConfig === "object" ? storedConfig : {};
  const next = overrides && typeof overrides === "object" ? overrides : {};
  return normalizeConfig({ ...base, ...next });
}

export function validateConfigForRequest(config) {
  if (!config || !config.apiBaseUrl) {
    return "API Base URL belum diisi. Buka Pengaturan ekstensi untuk mengisinya.";
  }
  let parsed;
  try {
    parsed = new URL(config.apiBaseUrl);
  } catch {
    return "Format API Base URL tidak valid. Gunakan URL diawali http:// atau https://.";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "API Base URL harus diawali http:// atau https://.";
  }
  if (!config.apiKey) {
    return "API Key belum diisi. Buka Pengaturan ekstensi untuk mengisinya.";
  }
  if (!config.model) {
    return "Nama Model belum diisi. Buka Pengaturan ekstensi untuk mengisinya.";
  }
  return null;
}
