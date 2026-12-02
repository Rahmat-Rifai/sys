import { normalizeConfig, validateConfigForRequest } from "./core/config.js";

const statusEl = document.getElementById("status");
const askBtn = document.getElementById("askBtn");
const optionsBtn = document.getElementById("optionsBtn");
const floatingToggle = document.getElementById("floatingToggle");
const answerBox = document.getElementById("answerBox");
const copyRow = document.getElementById("copyRow");
const copyBtn = document.getElementById("copyBtn");

let currentConfig = normalizeConfig({});
let lastAnswer = "";

async function init() {
  const stored = await chrome.storage.local.get("studyAssistantConfig");
  currentConfig = normalizeConfig(stored?.studyAssistantConfig);
  floatingToggle.checked = currentConfig.showFloatingButton;

  const err = validateConfigForRequest(currentConfig);
  if (err) {
    statusEl.className = "status warn";
    statusEl.textContent = err;
  } else {
    statusEl.className = "status ok";
    const effortNote = currentConfig.reasoningEffort ? ` (${currentConfig.reasoningEffort})` : "";
    statusEl.textContent = `Siap — Model: ${currentConfig.model}${effortNote}`;
  }
}

floatingToggle.addEventListener("change", async () => {
  currentConfig = { ...currentConfig, showFloatingButton: floatingToggle.checked };
  await chrome.storage.local.set({ studyAssistantConfig: currentConfig });
});

optionsBtn.addEventListener("click", async () => {
  try {
    await chrome.runtime.openOptionsPage();
  } catch {
    await chrome.tabs.create({ url: chrome.runtime.getURL("options.html") });
  }
});

copyBtn.addEventListener("click", async () => {
  if (!lastAnswer) return;
  let ok = false;
  try {
    await navigator.clipboard.writeText(lastAnswer);
    ok = true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = lastAnswer;
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    } catch {
      ok = false;
    }
  }
  copyBtn.textContent = ok ? "Tersalin!" : "Gagal menyalin";
  setTimeout(() => {
    copyBtn.textContent = "Salin Jawaban";
  }, 1500);
});

askBtn.addEventListener("click", async () => {
  askBtn.disabled = true;
  copyRow.style.display = "none";
  lastAnswer = "";
  answerBox.className = "answer visible";
  answerBox.textContent = "Membaca teks halaman & menghubungi AI...";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      throw new Error("Tab aktif tidak ditemukan.");
    }

    let extracted;
    try {
      extracted = await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_PAGE_TEXT" });
    } catch {
      throw new Error("Halaman ini tidak dapat dibaca (misal tab baru/halaman sistem). Coba muat ulang halaman web biasa.");
    }

    const res = await chrome.runtime.sendMessage({
      type: "ASK_AI",
      text: extracted?.text || "",
      pageTitle: extracted?.pageTitle || tab.title || "",
      isSelection: Boolean(extracted?.isSelection),
    });

    if (res && res.ok) {
      lastAnswer = res.answer || "";
      answerBox.className = "answer visible";
      answerBox.textContent = lastAnswer;
      copyRow.style.display = "flex";
    } else {
      answerBox.className = "answer visible error";
      answerBox.textContent = (res && res.error) || "Gagal memperoleh jawaban.";
    }
  } catch (err) {
    answerBox.className = "answer visible error";
    answerBox.textContent = err?.message || String(err);
  } finally {
    askBtn.disabled = false;
  }
});

init();
