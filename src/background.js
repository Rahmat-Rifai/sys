import { normalizeConfig } from "./core/config.js";
import { cleanExtractedText, buildStudyMessages } from "./core/extractor.js";
import { prepareImages } from "./core/images.js";
import { buildAskError } from "./core/ask-error.js";
import { imageRequestPlan } from "./core/vision.js";
import { askModel } from "./core/api-client.js";
import "./core/context.js";
import { createContextStore } from "./core/context-store.js";

async function loadConfig() {
  const stored = await chrome.storage.local.get("studyAssistantConfig");
  return normalizeConfig(stored?.studyAssistantConfig);
}

const contextStore = createContextStore({
  storage: chrome.storage.local,
  storageKey: ABAI_CONTEXT.STORAGE_KEY,
});

function isExtensionOriginSender(sender) {
  if (!sender || sender.id !== chrome.runtime.id) {
    return false;
  }
  const extPrefix = chrome.runtime.getURL("");
  return typeof sender.url === "string" && sender.url.startsWith(extPrefix);
}

function captureVisibleTab(windowId) {
  return new Promise((resolve, reject) => {
    chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 82 }, (dataUrl) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(dataUrl);
    });
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string" || sender?.id !== chrome.runtime.id) {
    return false;
  }

  if (message.type === "CAPTURE_SCREENSHOT") {
    (async () => {
      try {
        if (!sender?.tab || !Number.isInteger(sender.tab.windowId)) {
          throw new Error("Tab aktif tidak ditemukan.");
        }
        const dataUrl = await captureVisibleTab(sender.tab.windowId);
        if (typeof dataUrl !== "string" || !/^data:image\//i.test(dataUrl)) {
          throw new Error("Tangkapan layar tidak tersedia.");
        }
        sendResponse({ ok: true, dataUrl });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    })();
    return true;
  }

  if (message.type === "CONTEXT_SET_ENABLED" || message.type === "CONTEXT_CLEAR") {
    (async () => {
      try {
        if (message.type === "CONTEXT_SET_ENABLED" && typeof message.enabled !== "boolean") {
          sendResponse({ ok: false, error: "Nilai status konteks tidak valid." });
          return;
        }
        const context =
          message.type === "CONTEXT_CLEAR"
            ? await contextStore.clear()
            : await contextStore.setEnabled(message.enabled);
        sendResponse({ ok: true, context });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Gagal memperbarui konteks." });
      }
    })();
    return true;
  }

  if (message.type === "ASK_AI") {
    (async () => {
      let prepared = { images: [], failed: 0 };
      let imageWarning = "";
      let contextWarning = "";
      try {
        const config = await loadConfig();
        let contextState = ABAI_CONTEXT.normalizeState(null);
        try {
          contextState = await contextStore.load();
        } catch {
          contextWarning =
            "Konteks tidak bisa dibaca. Pertanyaan tetap dikirim tanpa konteks.";
        }
        const cleaned = cleanExtractedText(message.text);
        const requestedImages = Array.isArray(message.images) ? message.images.length : 0;
        const imagePlan = imageRequestPlan(config, requestedImages);
        imageWarning = imagePlan.warning;
        if (!cleaned && (!imagePlan.sendImages || requestedImages === 0)) {
          sendResponse({
            ok: false,
            error:
              "Tidak ada teks yang bisa dibaca di halaman ini. Aktifkan \"Sertakan gambar\" agar soal yang tampil sebagai gambar atau tangkapan layar bisa dibaca.",
            imageWarning,
          });
          return;
        }
        prepared = imagePlan.sendImages
          ? await prepareImages(message.images)
          : { images: [], failed: 0 };
        if (!cleaned && prepared.images.length === 0) {
          sendResponse({
            ok: false,
            error:
              "Tidak ada teks yang bisa dibaca dan gambar gagal dikirim. Coba muat ulang halaman lalu aktifkan \"Sertakan gambar\".",
            imageCount: 0,
            imageFailed: prepared.failed,
            imageWarning,
          });
          return;
        }
        const effectiveText =
          cleaned ||
          "Teks halaman tidak terbaca. Baca dan jawab soal yang terlihat pada gambar atau tangkapan layar berikut.";
        const messages = buildStudyMessages(
          config,
          effectiveText,
          message.pageTitle || "",
          Boolean(message.isSelection),
          prepared.images,
          ABAI_CONTEXT.formatContextForPrompt(contextState)
        );
        const answer = await askModel(
          { ...config, model: imagePlan.model || config.model },
          messages
        );
        let contextEnabled = contextState.enabled;
        let contextCount = contextState.entries.length;
        if (typeof answer === "string" && answer.trim()) {
          try {
            const saved = await contextStore.append(
              cleaned ||
                ABAI_CONTEXT.imageQuestionLabel(message.pageTitle || "", prepared.images),
              answer
            );
            contextEnabled = saved.enabled;
            contextCount = saved.entries.length;
          } catch {
            contextWarning = contextWarning
              ? `${contextWarning} Konteks gagal disimpan.`
              : "Jawaban berhasil, tetapi konteks gagal disimpan.";
          }
        }
        sendResponse({
          ok: true,
          answer,
          usedSelection: Boolean(message.isSelection),
          imageCount: prepared.images.length,
          imageFailed: prepared.failed,
          imageWarning,
          contextEnabled,
          contextCount,
          contextWarning,
        });
      } catch (err) {
        const error = buildAskError(err?.message, prepared.images.length);
        sendResponse({
          ok: false,
          error,
          imageCount: prepared.images.length,
          imageFailed: prepared.failed,
          imageWarning,
          contextWarning,
        });
      }
    })();
    return true;
  }

  if (message.type === "TEST_API") {
    if (!isExtensionOriginSender(sender)) {
      sendResponse({ ok: false, error: "Permintaan tes API hanya diizinkan dari halaman Pengaturan." });
      return false;
    }
    (async () => {
      try {
        const config = normalizeConfig(message.config);
        const answer = await askModel(config, [
          { role: "user", content: "Balas singkat dengan: Koneksi API berhasil." },
        ]);
        sendResponse({ ok: true, answer });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Tes koneksi gagal." });
      }
    })();
    return true;
  }

  return false;
});
