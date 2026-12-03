import { DEFAULT_CONFIG, mergeConfig, normalizeConfig, validateConfigForRequest } from "./core/config.js";

const apiBaseUrlEl = document.getElementById("apiBaseUrl");
const apiKeyEl = document.getElementById("apiKey");
const toggleKeyBtn = document.getElementById("toggleKeyBtn");
const modelEl = document.getElementById("model");
const visionModelEl = document.getElementById("visionModel");
const reasoningEffortEl = document.getElementById("reasoningEffort");
const systemPromptEl = document.getElementById("systemPrompt");
const showFloatingButtonEl = document.getElementById("showFloatingButton");
const saveBtn = document.getElementById("saveBtn");
const testBtn = document.getElementById("testBtn");
const resetPromptBtn = document.getElementById("resetPromptBtn");
const feedbackEl = document.getElementById("feedback");

function showFeedback(text, isError = false) {
  feedbackEl.className = isError ? "feedback err" : "feedback ok";
  feedbackEl.textContent = text;
}

let savedConfig = {};

function readFormValues() {
  return {
    apiBaseUrl: apiBaseUrlEl.value,
    apiKey: apiKeyEl.value,
    model: modelEl.value,
    visionModel: visionModelEl.value,
    reasoningEffort: reasoningEffortEl.value,
    systemPrompt: systemPromptEl.value,
    showFloatingButton: showFloatingButtonEl.checked,
  };
}

function readFormConfig(storedConfig = savedConfig) {
  return mergeConfig(storedConfig, readFormValues());
}

async function load() {
  const stored = await chrome.storage.local.get("studyAssistantConfig");
  const cfg = normalizeConfig(stored?.studyAssistantConfig);
  savedConfig = cfg;
  apiBaseUrlEl.value = cfg.apiBaseUrl;
  apiKeyEl.value = cfg.apiKey;
  modelEl.value = cfg.model;
  visionModelEl.value = cfg.visionModel;
  reasoningEffortEl.value = cfg.reasoningEffort;
  systemPromptEl.value = cfg.systemPrompt;
  showFloatingButtonEl.checked = cfg.showFloatingButton;
}

toggleKeyBtn.addEventListener("click", () => {
  const showing = apiKeyEl.type === "text";
  apiKeyEl.type = showing ? "password" : "text";
  toggleKeyBtn.textContent = showing ? "Lihat" : "Tutup";
});

resetPromptBtn.addEventListener("click", () => {
  systemPromptEl.value = DEFAULT_CONFIG.systemPrompt;
  showFeedback("Prompt dikembalikan ke default. Klik Simpan untuk menyimpan.");
});

saveBtn.addEventListener("click", async () => {
  try {
    const stored = await chrome.storage.local.get("studyAssistantConfig");
    const cfg = readFormConfig(stored?.studyAssistantConfig);
    savedConfig = cfg;
    await chrome.storage.local.set({ studyAssistantConfig: cfg });
    const err = validateConfigForRequest(cfg);
    if (err) {
      showFeedback(`Pengaturan disimpan, tetapi belum lengkap: ${err}`, true);
    } else {
      showFeedback("Pengaturan berhasil disimpan!");
    }
  } catch {
    showFeedback("Gagal menyimpan pengaturan. Coba muat ulang halaman ini.", true);
  }
});

testBtn.addEventListener("click", async () => {
  const cfg = readFormConfig();
  const err = validateConfigForRequest(cfg);
  if (err) {
    showFeedback(err, true);
    return;
  }
  testBtn.disabled = true;
  showFeedback("Menguji koneksi ke API...");
  try {
    const res = await chrome.runtime.sendMessage({ type: "TEST_API", config: cfg });
    if (res && res.ok) {
      showFeedback(`Koneksi berhasil! Balasan model:\n${res.answer}`);
    } else {
      showFeedback((res && res.error) || "Tes koneksi gagal.", true);
    }
  } catch (e) {
    showFeedback(`Gagal menjalankan tes: ${e?.message || e}`, true);
  } finally {
    testBtn.disabled = false;
  }
});

load();
