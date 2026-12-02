import { normalizeConfig } from "./core/config.js";
import { cleanExtractedText, buildStudyMessages } from "./core/extractor.js";
import { prepareImages } from "./core/images.js";
import { buildAskError } from "./core/ask-error.js";
import { imageRequestPlan } from "./core/vision.js";
import { askModel } from "./core/api-client.js";

async function loadConfig() {
  const stored = await chrome.storage.local.get("studyAssistantConfig");
  return normalizeConfig(stored?.studyAssistantConfig);
}

async function openOptionsSafely() {
  try {
    await chrome.runtime.openOptionsPage();
  } catch {
    await chrome.tabs.create({ url: chrome.runtime.getURL("options.html") });
  }
}

function isExtensionOriginSender(sender) {
  if (!sender || sender.id !== chrome.runtime.id) {
    return false;
  }
  const extPrefix = chrome.runtime.getURL("");
  return typeof sender.url === "string" && sender.url.startsWith(extPrefix);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string" || sender?.id !== chrome.runtime.id) {
    return false;
  }

  if (message.type === "OPEN_OPTIONS") {
    (async () => {
      try {
        await openOptionsSafely();
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "Gagal membuka pengaturan." });
      }
    })();
    return true;
  }

  if (message.type === "ASK_AI") {
    (async () => {
      let prepared = { images: [], failed: 0 };
      let imageWarning = "";
      try {
        const config = await loadConfig();
        const cleaned = cleanExtractedText(message.text);
        if (!cleaned) {
          sendResponse({
            ok: false,
            error: "Tidak ada teks yang bisa dibaca di halaman ini. Coba blok/pilih teks terlebih dahulu.",
          });
          return;
        }
        const requestedImages = Array.isArray(message.images) ? message.images.length : 0;
        const imagePlan = imageRequestPlan(config, requestedImages);
        imageWarning = imagePlan.warning;
        prepared = imagePlan.sendImages
          ? await prepareImages(message.images)
          : { images: [], failed: 0 };
        const messages = buildStudyMessages(
          config,
          cleaned,
          message.pageTitle || "",
          Boolean(message.isSelection),
          prepared.images
        );
        const answer = await askModel(
          { ...config, model: imagePlan.model || config.model },
          messages
        );
        sendResponse({
          ok: true,
          answer,
          usedSelection: Boolean(message.isSelection),
          imageCount: prepared.images.length,
          imageFailed: prepared.failed,
          imageWarning,
        });
      } catch (err) {
        const error = buildAskError(err?.message, prepared.images.length);
        sendResponse({
          ok: false,
          error,
          imageCount: prepared.images.length,
          imageFailed: prepared.failed,
          imageWarning,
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
