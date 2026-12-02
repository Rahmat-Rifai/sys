import { mergeConfig, normalizeConfig, validateConfigForRequest } from "./core/config.js";

const LAST_ANSWER_KEY = "studyAssistantLastAnswer";

const statusEl = document.getElementById("status");
const askBtn = document.getElementById("askBtn");
const imageToggle = document.getElementById("imageToggle");
const noticeEl = document.getElementById("notice");
const metaEl = document.getElementById("meta");
const answerBox = document.getElementById("answerBox");
const copyRow = document.getElementById("copyRow");
const copyBtn = document.getElementById("copyBtn");
const openTabBtn = document.getElementById("openTabBtn");

let currentConfig = normalizeConfig({});
let lastAnswer = "";
let initialized = false;

imageToggle.disabled = true;
askBtn.disabled = true;

function setNotice(text) {
  const message = typeof text === "string" ? text.trim() : "";
  noticeEl.textContent = message;
  noticeEl.classList.toggle("show", message.length > 0);
}

function setMeta(text) {
  metaEl.textContent = typeof text === "string" ? text : "";
}

function answerScope(tab) {
  return {
    tabId: tab && Number.isInteger(tab.id) ? tab.id : null,
    pageUrl: typeof tab?.url === "string" ? tab.url : "",
  };
}

async function saveLastAnswer(answer, meta, notice, tab) {
  try {
    await chrome.storage.session.set({
      [LAST_ANSWER_KEY]: {
        answer,
        meta,
        notice,
        ...answerScope(tab),
        savedAt: Date.now(),
      },
    });
  } catch {
    // Jawaban tetap tampil di popup walau session storage tidak tersedia.
  }
}

async function restoreLastAnswer() {
  try {
    const stored = await chrome.storage.session.get(LAST_ANSWER_KEY);
    const saved = stored?.[LAST_ANSWER_KEY];
    if (!saved || typeof saved.answer !== "string" || saved.answer.length === 0) return;
    if (Number.isInteger(saved.tabId)) {
      let tab;
      try {
        [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      } catch {
        return;
      }
      if (!tab || tab.id !== saved.tabId) return;
      const samePage =
        typeof saved.pageUrl !== "string" ||
        saved.pageUrl.length === 0 ||
        !tab.url ||
        tab.url === saved.pageUrl;
      if (!samePage) return;
    }
    lastAnswer = saved.answer;
    answerBox.className = "answer visible";
    answerBox.textContent = lastAnswer;
    setMeta(saved.meta);
    setNotice(saved.notice);
    copyRow.style.display = "flex";
  } catch {
    // Tidak ada jawaban tersimpan yang bisa dipulihkan.
  }
}

async function init() {
  let configReadFailed = false;
  try {
    const stored = await chrome.storage.local.get("studyAssistantConfig");
    currentConfig = normalizeConfig(stored?.studyAssistantConfig);
  } catch {
    configReadFailed = true;
    statusEl.className = "status warn";
    statusEl.textContent = "Gagal membaca pengaturan. Buka Pengaturan ekstensi untuk memeriksanya.";
  }

  imageToggle.checked = currentConfig.includeImages === true;

  if (!configReadFailed) {
    const err = validateConfigForRequest(currentConfig);
    if (err) {
      statusEl.className = "status warn";
      statusEl.textContent = err;
    } else {
      statusEl.className = "status ok";
      const effortNote = currentConfig.reasoningEffort ? ` (${currentConfig.reasoningEffort})` : "";
      statusEl.textContent = `Siap. Model: ${currentConfig.model}${effortNote}`;
    }
  }

  await restoreLastAnswer();
  initialized = true;
  imageToggle.disabled = false;
  askBtn.disabled = false;
}

imageToggle.addEventListener("change", async () => {
  if (!initialized) return;
  try {
    const stored = await chrome.storage.local.get("studyAssistantConfig");
    currentConfig = mergeConfig(stored?.studyAssistantConfig, {
      includeImages: imageToggle.checked,
    });
    await chrome.storage.local.set({ studyAssistantConfig: currentConfig });
  } catch {
    // Pilihan tetap berlaku di sesi ini walau penyimpanan gagal.
  }
});

copyBtn.addEventListener("click", async () => {
  if (!lastAnswer) return;
  let ok = false;
  try {
    await navigator.clipboard.writeText(lastAnswer);
    ok = true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = lastAnswer;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    document.body.appendChild(ta);
    try {
      ta.select();
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    } finally {
      ta.remove();
    }
  }
  copyBtn.textContent = ok ? "Tersalin!" : "Gagal menyalin";
  setTimeout(() => {
    copyBtn.textContent = "Salin jawaban";
  }, 1500);
});

openTabBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("answer.html") });
});

askBtn.addEventListener("click", async () => {
  askBtn.disabled = true;
  copyRow.style.display = "none";
  lastAnswer = "";
  setNotice("");
  setMeta("");
  try {
    await chrome.storage.session.remove(LAST_ANSWER_KEY);
  } catch {
    // Jawaban lama tidak bisa dihapus, tetapi tetap tidak ditampilkan.
  }
  const includeImages = imageToggle.checked;
  answerBox.className = "answer visible";
  answerBox.textContent = includeImages
    ? "Membaca teks dan gambar halaman, lalu menghubungi AI..."
    : "Membaca teks halaman dan menghubungi AI...";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      throw new Error("Tab aktif tidak ditemukan.");
    }

    let extracted;
    try {
      extracted = await chrome.tabs.sendMessage(tab.id, {
        type: "EXTRACT_PAGE_TEXT",
        includeImages,
      });
    } catch {
      throw new Error(
        "Halaman ini tidak dapat dibaca (misal tab baru/halaman sistem). Coba muat ulang halaman web biasa."
      );
    }

    const sourceMeta = extracted?.isSelection ? "Sumber: Teks terpilih" : "Sumber: Halaman web";
    const images = includeImages ? extracted?.images || [] : [];

    const res = await chrome.runtime.sendMessage({
      type: "ASK_AI",
      text: extracted?.text || "",
      pageTitle: extracted?.pageTitle || tab.title || "",
      isSelection: Boolean(extracted?.isSelection),
      images,
    });

    if (res && res.ok) {
      lastAnswer = res.answer || "";
      answerBox.className = "answer visible";
      answerBox.textContent = lastAnswer;
      const notice = typeof res.imageWarning === "string" ? res.imageWarning : "";
      setNotice(notice);
      const meta = includeImages
        ? ABAI_IMAGE_PICKER.buildImageMeta(sourceMeta, images.length, res.imageCount, res.imageFailed)
        : sourceMeta;
      setMeta(meta);
      await saveLastAnswer(lastAnswer, meta, notice, tab);
      copyRow.style.display = "flex";
    } else {
      setNotice(res && res.imageWarning);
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
