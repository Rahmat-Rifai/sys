(() => {
  if (window.__asistenBelajarAiLoaded) {
    return;
  }
  window.__asistenBelajarAiLoaded = true;

  const HOST_ID = "asisten-belajar-ai-root";
  const ALWAYS_SKIP_TAGS = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "SVG",
    "CANVAS",
    "IFRAME",
    "NAV",
    "TEMPLATE",
  ]);
  const OUTER_CHROME_TAGS = new Set(["HEADER", "FOOTER"]);
  const BLOCK_TAGS = new Set([
    "P",
    "DIV",
    "LI",
    "TR",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "BLOCKQUOTE",
    "PRE",
    "SECTION",
    "ARTICLE",
    "MAIN",
    "BR",
  ]);

  let shadowRoot = null;
  let triggerBtn = null;
  let panelEl = null;
  let bodyEl = null;
  let metaEl = null;
  let copyBtn = null;
  let lastAnswer = "";
  let inFlight = false;
  let showFloatingButton = true;

  function isElementHidden(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    if (el.id === HOST_ID) return true;
    if (el.hidden || el.getAttribute("aria-hidden") === "true") return true;
    if (el.tagName === "INPUT" && (el.type === "password" || el.type === "hidden")) return true;
    try {
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return true;
    } catch {
      return false;
    }
    return false;
  }

  function closestBlockElement(node, stopEl) {
    let cur = node ? node.parentElement : null;
    while (cur && cur !== stopEl) {
      if (BLOCK_TAGS.has(cur.tagName)) return cur;
      cur = cur.parentElement;
    }
    return stopEl;
  }

  function extractFromContainer(rootEl, insideSemanticContent) {
    if (!rootEl) return "";
    const lines = [];
    let currentBlock = null;
    let currentLine = [];
    let totalChars = 0;

    const flushLine = () => {
      if (currentLine.length > 0) {
        const line = currentLine.join(" ").replace(/\s+/g, " ").trim();
        if (line) {
          lines.push(line);
          totalChars += line.length + 1;
        }
        currentLine = [];
      }
    };

    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (ALWAYS_SKIP_TAGS.has(node.tagName) || isElementHidden(node)) {
            return NodeFilter.FILTER_REJECT;
          }
          if (!insideSemanticContent && OUTER_CHROME_TAGS.has(node.tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_SKIP;
        }
        const text = node.nodeValue ? node.nodeValue.trim() : "";
        return text.length > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    });

    let current;
    while ((current = walker.nextNode())) {
      const block = closestBlockElement(current, rootEl);
      if (block !== currentBlock) {
        flushLine();
        currentBlock = block;
      }
      currentLine.push(current.nodeValue.trim());
      if (totalChars > 14000) break;
    }
    flushLine();
    return lines.join("\n");
  }

  function extractPagePayload() {
    const selection = window.getSelection ? window.getSelection().toString().trim() : "";
    if (selection.length > 0) {
      return {
        text: selection,
        pageTitle: document.title || "",
        isSelection: true,
      };
    }

    const mainEl = document.querySelector("main, [role='main']");
    let text = mainEl ? extractFromContainer(mainEl, true) : "";
    if (text.trim().length < 40) {
      const articles = document.querySelectorAll("article");
      if (articles.length === 1) {
        text = extractFromContainer(articles[0], true);
      }
    }
    if (text.trim().length < 40) {
      text = extractFromContainer(document.body, false);
    }

    return {
      text,
      pageTitle: document.title || "",
      isSelection: false,
    };
  }

  async function copyTextWithFallback(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to legacy textarea fallback
      }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
      (document.body || document.documentElement).appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function ensureUi() {
    if (shadowRoot && shadowRoot.host && shadowRoot.host.isConnected) return;
    const mountTarget = document.documentElement || document.body;
    if (!mountTarget) return;

    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();

    const host = document.createElement("div");
    host.id = HOST_ID;
    shadowRoot = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      :host {
        all: initial;
        position: fixed;
        right: 14px;
        bottom: calc(18px + env(safe-area-inset-bottom, 0px));
        z-index: 2147483647;
        font-family: system-ui, -apple-system, sans-serif;
        direction: ltr;
        text-align: left;
      }
      .wrap { display:flex; flex-direction:column; align-items:flex-end; gap:10px; }
      .trigger {
        display:inline-flex; align-items:center; gap:6px;
        background:#2563EB; color:#FFFFFF; border:2px solid #FFFFFF;
        border-radius:999px; padding:10px 14px; font-size:13px; font-weight:700;
        box-shadow:0 4px 14px rgba(15,23,42,0.28); cursor:pointer;
        user-select:none; touch-action:manipulation; font-family:inherit;
      }
      .trigger:active { transform:scale(0.97); }
      .trigger.hidden { display:none; }
      .panel {
        display:none; flex-direction:column;
        width:min(360px, calc(100vw - 28px)); max-height:58vh;
        background:#0F172A; color:#F8FAFC; border:1px solid #334155;
        border-radius:14px; box-shadow:0 10px 30px rgba(15,23,42,0.45);
        overflow:hidden;
      }
      .panel.open { display:flex; }
      .header {
        display:flex; align-items:center; justify-content:space-between; gap:8px;
        padding:10px 12px; background:#1E293B; border-bottom:1px solid #334155;
      }
      .title { font-size:13px; font-weight:700; color:#E2E8F0; }
      .header-actions { display:flex; align-items:center; gap:6px; }
      .mini-btn {
        background:#334155; color:#F8FAFC; border:none; border-radius:8px;
        padding:5px 9px; font-size:12px; cursor:pointer; font-family:inherit;
      }
      .mini-btn:hover { background:#475569; }
      .close-btn {
        background:#DC2626; color:#FFFFFF; border:none; border-radius:8px;
        padding:5px 9px; font-size:12px; font-weight:700; cursor:pointer; font-family:inherit;
      }
      .body {
        padding:12px; overflow-y:auto; font-size:13.5px; line-height:1.55;
        white-space:pre-wrap; word-break:break-word; color:#F1F5F9;
      }
      .body.error { color:#FCA5A5; }
      .footer {
        display:flex; align-items:center; justify-content:space-between; gap:8px;
        padding:8px 12px; background:#1E293B; border-top:1px solid #334155;
        font-size:11.5px; color:#94A3B8;
      }
    `;

    const wrap = document.createElement("div");
    wrap.className = "wrap";

    panelEl = document.createElement("div");
    panelEl.className = "panel";

    const header = document.createElement("div");
    header.className = "header";
    const title = document.createElement("span");
    title.className = "title";
    title.textContent = "Asisten Belajar AI";

    const actions = document.createElement("div");
    actions.className = "header-actions";

    copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "mini-btn";
    copyBtn.textContent = "Salin";
    copyBtn.addEventListener("click", async () => {
      if (!lastAnswer) return;
      const ok = await copyTextWithFallback(lastAnswer);
      copyBtn.textContent = ok ? "Tersalin" : "Gagal";
      setTimeout(() => {
        if (copyBtn) copyBtn.textContent = "Salin";
      }, 1500);
    });

    const settingsBtn = document.createElement("button");
    settingsBtn.type = "button";
    settingsBtn.className = "mini-btn";
    settingsBtn.textContent = "Setelan";
    settingsBtn.addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" }).catch(() => {});
    });

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "close-btn";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Tutup jawaban");
    closeBtn.addEventListener("click", () => {
      panelEl.classList.remove("open");
    });

    actions.append(copyBtn, settingsBtn, closeBtn);
    header.append(title, actions);

    bodyEl = document.createElement("div");
    bodyEl.className = "body";

    const footer = document.createElement("div");
    footer.className = "footer";
    metaEl = document.createElement("span");
    metaEl.textContent = "Siap membaca halaman";

    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "mini-btn";
    retryBtn.textContent = "Baca Ulang";
    retryBtn.addEventListener("click", () => runStudyQuery());

    footer.append(metaEl, retryBtn);
    panelEl.append(header, bodyEl, footer);

    triggerBtn = document.createElement("button");
    triggerBtn.type = "button";
    triggerBtn.className = "trigger";
    triggerBtn.textContent = "Tanya AI";
    triggerBtn.addEventListener("click", () => runStudyQuery());

    wrap.append(panelEl, triggerBtn);
    shadowRoot.append(style, wrap);
    mountTarget.appendChild(host);
    syncVisibility();
  }

  function syncVisibility() {
    if (!triggerBtn) return;
    if (showFloatingButton) {
      triggerBtn.classList.remove("hidden");
    } else {
      triggerBtn.classList.add("hidden");
    }
  }

  async function runStudyQuery() {
    ensureUi();
    if (!panelEl || inFlight) return;
    inFlight = true;
    lastAnswer = "";
    panelEl.classList.add("open");
    bodyEl.className = "body";
    bodyEl.textContent = "Membaca teks & meminta penjelasan dari AI...";

    const payload = extractPagePayload();
    metaEl.textContent = payload.isSelection ? "Sumber: Teks terpilih" : "Sumber: Halaman web";

    try {
      const res = await chrome.runtime.sendMessage({
        type: "ASK_AI",
        text: payload.text,
        pageTitle: payload.pageTitle,
        isSelection: payload.isSelection,
      });
      if (res && res.ok) {
        lastAnswer = res.answer || "";
        bodyEl.className = "body";
        bodyEl.textContent = lastAnswer;
      } else {
        bodyEl.className = "body error";
        bodyEl.textContent = (res && res.error) || "Gagal mendapatkan jawaban dari API.";
      }
    } catch (err) {
      bodyEl.className = "body error";
      bodyEl.textContent = `Gagal menghubungi layanan ekstensi: ${err?.message || err}`;
    } finally {
      inFlight = false;
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message && message.type === "EXTRACT_PAGE_TEXT") {
      sendResponse(extractPagePayload());
      return false;
    }
    return false;
  });

  chrome.storage.local.get("studyAssistantConfig", (res) => {
    const cfg = res?.studyAssistantConfig;
    showFloatingButton = cfg && typeof cfg.showFloatingButton === "boolean" ? cfg.showFloatingButton : true;
    ensureUi();
    syncVisibility();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes.studyAssistantConfig) return;
    const next = changes.studyAssistantConfig.newValue;
    showFloatingButton = next && typeof next.showFloatingButton === "boolean" ? next.showFloatingButton : true;
    ensureUi();
    syncVisibility();
  });
})();
