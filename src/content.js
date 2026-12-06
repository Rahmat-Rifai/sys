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
  let hostEl = null;
  let triggerBtn = null;
  let panelEl = null;
  let noticeEl = null;
  let bodyEl = null;
  let metaEl = null;
  let copyBtn = null;
  let transparentToggleEl = null;
  let imageToggleEl = null;
  let contextToggleBtn = null;
  let contextClearBtn = null;
  let contextState = ABAI_CONTEXT.normalizeState(null);
  let metaBase = "Siap membaca halaman";
  let metaContextOverride = "";
  let contextEventSeen = false;
  let lastAnswer = "";
  let inFlight = false;
  let showFloatingButton = true;
  let buttonStyle = "visible";
  let includeImages = false;
  let position = null;
  let dragState = null;
  let suppressClick = false;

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

  function imageLabel(img) {
    const figure = img.closest("figure");
    const caption = figure ? figure.querySelector("figcaption") : null;
    const raw = (caption?.textContent || img.alt || "").replace(/\s+/g, " ").trim();
    return raw.slice(0, 120);
  }

  function collectPageImageDescriptors() {
    const descriptors = [];
    for (const img of document.querySelectorAll("img")) {
      const url = img.currentSrc || img.src;
      if (!ABAI_IMAGE_PICKER.isAllowedUrl(url)) continue;
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      if (width < 100 || height < 100 || width * height < 20000) continue;
      if (isElementHidden(img)) continue;
      const rect = img.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80) continue;
      const inMain = Boolean(img.closest("article, main, [role='main']"));
      const inSection = Boolean(img.closest("header, footer, nav, aside"));
      if (!inMain && inSection) continue;
      descriptors.push({
        url,
        label: imageLabel(img),
        naturalWidth: width,
        naturalHeight: height,
        hidden: false,
        rectWidth: rect.width,
        rectHeight: rect.height,
        inMain,
        inSection,
      });
    }
    return descriptors;
  }

  function nextPaint() {
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      requestAnimationFrame(() => requestAnimationFrame(finish));
      setTimeout(finish, 120);
    });
  }

  async function capturePageScreenshot() {
    if (!hostEl) return null;
    const previousVisibility = hostEl.style.visibility;
    hostEl.style.visibility = "hidden";
    try {
      await nextPaint();
      const res = await chrome.runtime.sendMessage({ type: "CAPTURE_SCREENSHOT" });
      if (!res || res.ok !== true || typeof res.dataUrl !== "string") return null;
      if (!/^data:image\//i.test(res.dataUrl)) return null;
      const dpr = Math.max(1, Number(window.devicePixelRatio) || 1);
      return {
        url: res.dataUrl,
        label: "Tangkapan layar halaman",
        naturalWidth: Math.max(100, Math.round(window.innerWidth * dpr)),
        naturalHeight: Math.max(100, Math.round(window.innerHeight * dpr)),
        hidden: false,
        rectWidth: Math.max(80, window.innerWidth),
        rectHeight: Math.max(80, window.innerHeight),
        inMain: true,
      };
    } catch {
      return null;
    } finally {
      hostEl.style.visibility = previousVisibility;
    }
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

  function setNotice(text) {
    if (!noticeEl) return;
    const message = typeof text === "string" ? text.trim() : "";
    noticeEl.textContent = message;
    noticeEl.classList.toggle("show", message.length > 0);
  }

  function applyConfig(rawConfig) {
    const cfg = rawConfig && typeof rawConfig === "object" ? rawConfig : {};
    showFloatingButton =
      typeof cfg.showFloatingButton === "boolean" ? cfg.showFloatingButton : true;
    buttonStyle = cfg.buttonStyle === "transparent" ? "transparent" : "visible";
    includeImages = cfg.includeImages === true;
    if (imageToggleEl) imageToggleEl.checked = includeImages;
    syncVisibility();
  }

  function clampToViewport(left, top) {
    return ABAI_FLOATING_BUTTON.clampPosition({
      left,
      top,
      width: 46,
      height: 46,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  }

  function applyPosition(pos) {
    if (!hostEl || !pos) return;
    position = pos;
    hostEl.style.left = `${pos.left}px`;
    hostEl.style.top = `${pos.top}px`;
    hostEl.style.right = "auto";
    hostEl.style.bottom = "auto";
  }

  function loadPosition(raw) {
    if (!raw || typeof raw.left !== "number" || typeof raw.top !== "number") return;
    applyPosition(clampToViewport(raw.left, raw.top));
  }

  function moveByDrag(dx, dy) {
    if (!dragState) return;
    applyPosition(clampToViewport(dragState.left + dx, dragState.top + dy));
  }

  function persistPosition() {
    if (!position) return;
    try {
      chrome.storage.local
        .set({ floatingButtonPosition: { left: position.left, top: position.top } })
        .catch(() => {});
    } catch {
      // Konteks ekstensi sudah tidak valid (mis. setelah reload ekstensi).
    }
  }

  function cancelDrag() {
    if (!dragState) return;
    const wasDragging = dragState.dragging;
    dragState = null;
    if (wasDragging) persistPosition();
  }

  function attachDragHandlers() {
    triggerBtn.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      if (dragState) {
        if (dragState.pointerId === event.pointerId) return;
        dragState = null;
      }
      const rect = hostEl.getBoundingClientRect();
      dragState = {
        startX: event.clientX,
        startY: event.clientY,
        left: rect.left,
        top: rect.top,
        pointerId: event.pointerId,
        dragging: false,
      };
      try {
        triggerBtn.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture tidak tersedia; drag tetap jalan selama pointer di tombol.
      }
    });

    triggerBtn.addEventListener("pointermove", (event) => {
      if (!dragState || event.pointerId !== dragState.pointerId) return;
      const dx = event.clientX - dragState.startX;
      const dy = event.clientY - dragState.startY;
      if (!dragState.dragging) {
        if (!ABAI_FLOATING_BUTTON.isDrag(dx, dy)) return;
        dragState.dragging = true;
      }
      event.preventDefault();
      moveByDrag(dx, dy);
    });

    const finishDrag = (event) => {
      if (!dragState || event.pointerId !== dragState.pointerId) return;
      const wasDragging = dragState.dragging;
      dragState = null;
      try {
        triggerBtn.releasePointerCapture(event.pointerId);
      } catch {
        // Abaikan bila capture sudah lepas.
      }
      if (wasDragging) {
        suppressClick = true;
        window.setTimeout(() => {
          suppressClick = false;
        }, 0);
        persistPosition();
      }
    };
    triggerBtn.addEventListener("pointerup", finishDrag);
    triggerBtn.addEventListener("pointercancel", finishDrag);
    triggerBtn.addEventListener("lostpointercapture", cancelDrag);
  }

  function updatePanelPlacement() {
    if (!panelEl || !triggerBtn) return;
    const triggerRect = triggerBtn.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const panelWidth = Math.min(360, viewportWidth - 28);
    const panelMaxHeight = Math.min(Math.round(viewportHeight * 0.58), viewportHeight - 28);
    const placement = ABAI_FLOATING_BUTTON.choosePanelPlacement({
      triggerLeft: triggerRect.left,
      triggerTop: triggerRect.top,
      triggerWidth: triggerRect.width,
      triggerHeight: triggerRect.height,
      panelWidth,
      panelMaxHeight,
      viewportWidth,
      viewportHeight,
    });
    panelEl.classList.toggle("below", placement.vertical === "below");
    panelEl.classList.toggle("align-left", placement.align === "left");
    panelEl.style.maxWidth = `${placement.maxWidth}px`;
    const space =
      placement.vertical === "above"
        ? triggerRect.top - 10
        : viewportHeight - triggerRect.bottom - 10;
    panelEl.style.maxHeight = `${Math.max(120, Math.min(panelMaxHeight, space))}px`;
  }

  async function onTransparentToggleChange() {
    buttonStyle = transparentToggleEl.checked ? "transparent" : "visible";
    syncVisibility();
    try {
      const stored = await chrome.storage.local.get("studyAssistantConfig");
      const current = stored?.studyAssistantConfig;
      const next = current && typeof current === "object" ? { ...current } : {};
      next.buttonStyle = buttonStyle;
      await chrome.storage.local.set({ studyAssistantConfig: next });
    } catch {
      // Gaya tetap berlaku di sesi ini walau penyimpanan gagal.
    }
  }

  async function onImageToggleChange() {
    includeImages = imageToggleEl.checked;
    try {
      const stored = await chrome.storage.local.get("studyAssistantConfig");
      const current = stored?.studyAssistantConfig;
      const next = current && typeof current === "object" ? { ...current } : {};
      next.includeImages = includeImages;
      await chrome.storage.local.set({ studyAssistantConfig: next });
    } catch {
      // Pilihan tetap berlaku di sesi ini walau penyimpanan gagal.
    }
  }

  function renderMeta() {
    if (!metaEl) return;
    metaEl.textContent = `${metaBase}${metaContextOverride || contextMetaSuffix()}`;
  }

  function setMeta(base, contextSuffixOverride = "") {
    metaBase = typeof base === "string" && base ? base : metaBase;
    metaContextOverride = contextSuffixOverride;
    renderMeta();
  }

  function applyContextState(raw) {
    contextState = ABAI_CONTEXT.normalizeState(raw);
    metaContextOverride = "";
    if (contextToggleBtn) {
      contextToggleBtn.textContent = contextState.enabled ? "Konteks: aktif" : "Konteks: mati";
      contextToggleBtn.classList.toggle("active", contextState.enabled);
      contextToggleBtn.setAttribute("aria-pressed", contextState.enabled ? "true" : "false");
    }
    if (contextClearBtn) {
      contextClearBtn.disabled = contextState.entries.length === 0;
    }
    renderMeta();
  }

  function contextMetaSuffix() {
    const meta = ABAI_CONTEXT.contextMeta(contextState);
    return meta ? ` • ${meta}` : "";
  }

  function responseContextSuffix(res) {
    if (res && typeof res.contextEnabled === "boolean" && typeof res.contextCount === "number") {
      if (!res.contextEnabled) return "";
      const count = Math.max(0, Math.trunc(res.contextCount));
      return count > 0 ? ` • Konteks: ${count} soal` : " • Konteks aktif";
    }
    return contextMetaSuffix();
  }

  async function applyContextMutation(message, failureText) {
    try {
      const res = await chrome.runtime.sendMessage(message);
      if (res && res.ok && res.context) {
        setNotice("");
        applyContextState(res.context);
        return true;
      }
      setNotice((res && res.error) || failureText);
      return false;
    } catch (err) {
      setNotice(`${failureText} ${err?.message || ""}`.trim());
      return false;
    }
  }

  async function onContextToggle() {
    await applyContextMutation(
      { type: "CONTEXT_SET_ENABLED", enabled: !contextState.enabled },
      "Gagal mengubah status konteks."
    );
  }

  async function onContextClear() {
    if (contextState.entries.length === 0) return;
    if (!window.confirm("Hapus semua konteks soal?")) return;
    await applyContextMutation({ type: "CONTEXT_CLEAR" }, "Gagal menghapus konteks.");
  }

  function ensureUi() {
    if (shadowRoot && shadowRoot.host && shadowRoot.host.isConnected) return;
    const mountTarget = document.documentElement || document.body;
    if (!mountTarget) return;

    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();

    const host = document.createElement("div");
    host.id = HOST_ID;
    hostEl = host;
    shadowRoot = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      :host {
        all: initial;
        position: fixed;
        right: 14px;
        bottom: calc(18px + env(safe-area-inset-bottom, 0px));
        z-index: 2147483647;
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        direction: ltr;
        text-align: left;
      }
      .wrap { display:flex; flex-direction:column; align-items:flex-end; }
      .trigger {
        box-sizing:border-box; width:44px; height:44px; padding:0;
        display:inline-flex; align-items:center; justify-content:center;
        background:#1C1B18; color:#FFFFFF;
        border:1px solid rgba(255,255,255,0.18);
        border-radius:50%;
        box-shadow:0 2px 6px rgba(28,27,24,0.22); cursor:pointer;
        user-select:none; touch-action:none; font-family:inherit;
        transition:background-color 140ms ease, transform 140ms ease;
      }
      .trigger:hover { background:#2A2823; }
      .trigger:active { transform:scale(0.97); }
      .trigger:focus-visible { outline:2px solid #A33A1F; outline-offset:2px; }
      .trigger.hidden { display:none; }
      .trigger.transparent { opacity:0; }
      .panel {
        position:absolute; right:0; bottom:calc(100% + 10px);
        box-sizing:border-box;
        display:none; flex-direction:column;
        width:min(360px, calc(100vw - 28px)); max-height:58vh;
        background:#FFFDF9; color:#1C1B18; border:1px solid #E2DED3;
        border-radius:12px; box-shadow:0 6px 20px rgba(28,27,24,0.14);
        overflow:hidden;
      }
      .panel.below { bottom:auto; top:calc(100% + 10px); }
      .panel.align-left { right:auto; left:0; }
      .panel.open { display:flex; }
      .notice {
        display:none; padding:9px 14px;
        background:#F7F5F0; color:#A33A1F;
        border-bottom:1px solid #E2DED3;
        font-size:12px; line-height:1.5; white-space:pre-wrap;
      }
      .notice.show { display:block; }
      .header {
        display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;
        padding:10px 12px; background:#FFFDF9; border-bottom:1px solid #E2DED3;
      }
      .title {
        min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
        font-size:13px; font-weight:650; color:#1C1B18; letter-spacing:-0.01em;
      }
      .header-actions { display:flex; align-items:center; flex-wrap:wrap; gap:4px; }
      .mini-btn {
        background:transparent; color:#4A463E; border:1px solid transparent; border-radius:6px;
        padding:5px 8px; font-size:12px; font-weight:500; cursor:pointer; font-family:inherit;
        transition:background-color 120ms ease, color 120ms ease;
      }
      .mini-btn:hover { background:#F1EEE6; color:#1C1B18; }
      .mini-btn:focus-visible { outline:2px solid #A33A1F; outline-offset:1px; }
      .close-btn {
        background:transparent; color:#4A463E; border:1px solid transparent; border-radius:6px;
        padding:5px 8px; font-size:16px; line-height:1; font-weight:400; cursor:pointer; font-family:inherit;
        transition:background-color 120ms ease, color 120ms ease;
      }
      .close-btn:hover { background:#F1EEE6; color:#1C1B18; }
      .close-btn:focus-visible { outline:2px solid #A33A1F; outline-offset:1px; }
      .body {
        padding:12px 14px; overflow-y:auto; font-size:13.5px; line-height:1.6;
        white-space:pre-wrap; word-break:break-word; color:#1C1B18; background:#FFFDF9;
      }
      .body.error { color:#B42318; }
      .footer {
        display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px;
        padding:8px 12px; background:#F7F5F0; border-top:1px solid #E2DED3;
        font-size:11px; color:#6B665C;
      }
      .footer > span:first-child { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .footer .mini-btn { border-color:#8A8377; background:#FFFDF9; padding:4px 7px; font-size:11px; }
      .footer .mini-btn:hover { background:#F1EEE6; }
      .footer .mini-btn.active { border-color:#A33A1F; background:#A33A1F; color:#FFFDF9; }
      .footer .mini-btn.active:hover { background:#8E321B; }
      .footer .mini-btn:disabled { opacity:0.45; cursor:default; }
      .footer .mini-btn:disabled:hover { background:#FFFDF9; }
      .mini-toggle {
        display:inline-flex; align-items:center; gap:5px;
        font-size:11px; color:#4A463E; cursor:pointer; user-select:none; white-space:nowrap;
      }
      .mini-toggle input { margin:0; width:13px; height:13px; accent-color:#A33A1F; }
      .mini-toggle input:focus-visible { outline:2px solid #A33A1F; outline-offset:1px; }
      @media (prefers-reduced-motion: reduce) {
        .trigger, .mini-btn, .close-btn { transition:none; }
        .trigger:active { transform:none; }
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
    title.textContent = "Ask AI";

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

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "close-btn";
    closeBtn.textContent = "×";
    closeBtn.setAttribute("aria-label", "Tutup jawaban");
    closeBtn.addEventListener("click", () => {
      closePanel();
    });

    actions.append(copyBtn, closeBtn);
    header.append(title, actions);

    noticeEl = document.createElement("div");
    noticeEl.className = "notice";
    noticeEl.setAttribute("role", "status");

    bodyEl = document.createElement("div");
    bodyEl.className = "body";
    bodyEl.setAttribute("aria-live", "polite");

    const footer = document.createElement("div");
    footer.className = "footer";
    metaEl = document.createElement("span");
    metaEl.textContent = "Siap membaca halaman";

    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "mini-btn";
    retryBtn.textContent = "Baca ulang";
    retryBtn.addEventListener("click", () => runStudyQuery());

    contextToggleBtn = document.createElement("button");
    contextToggleBtn.type = "button";
    contextToggleBtn.className = "mini-btn";
    contextToggleBtn.addEventListener("click", () => {
      onContextToggle();
    });

    contextClearBtn = document.createElement("button");
    contextClearBtn.type = "button";
    contextClearBtn.className = "mini-btn";
    contextClearBtn.textContent = "Hapus konteks";
    contextClearBtn.addEventListener("click", () => {
      onContextClear();
    });

    transparentToggleEl = document.createElement("input");
    transparentToggleEl.type = "checkbox";
    transparentToggleEl.id = "transparentToggle";
    transparentToggleEl.addEventListener("change", () => {
      onTransparentToggleChange();
    });

    const transparentLabel = document.createElement("label");
    transparentLabel.className = "mini-toggle";
    transparentLabel.append(transparentToggleEl, document.createTextNode("Tombol transparan"));

    imageToggleEl = document.createElement("input");
    imageToggleEl.type = "checkbox";
    imageToggleEl.id = "imageToggle";
    imageToggleEl.checked = includeImages;
    imageToggleEl.addEventListener("change", () => {
      onImageToggleChange();
    });

    const imageLabelEl = document.createElement("label");
    imageLabelEl.className = "mini-toggle";
    imageLabelEl.append(imageToggleEl, document.createTextNode("Sertakan gambar"));

    footer.append(
      metaEl,
      contextToggleBtn,
      contextClearBtn,
      transparentLabel,
      imageLabelEl,
      retryBtn
    );
    panelEl.append(header, noticeEl, bodyEl, footer);

    triggerBtn = document.createElement("button");
    triggerBtn.type = "button";
    triggerBtn.className = "trigger";
    triggerBtn.setAttribute("aria-label", "Ask AI");
    attachDragHandlers();
    triggerBtn.addEventListener("click", () => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      runStudyQuery();
    });

    wrap.append(panelEl, triggerBtn);
    shadowRoot.append(style, wrap);
    mountTarget.appendChild(host);
    applyContextState(contextState);
    syncVisibility();
  }

  function syncVisibility() {
    if (!triggerBtn) return;
    const state = ABAI_FLOATING_BUTTON.resolveButtonState(showFloatingButton, buttonStyle);
    triggerBtn.classList.toggle("hidden", state === "hidden");
    triggerBtn.classList.toggle("transparent", state === "transparent");
    if (transparentToggleEl) {
      transparentToggleEl.checked = buttonStyle === "transparent";
    }
  }

  function closePanel() {
    if (panelEl) panelEl.classList.remove("open");
  }

  async function runStudyQuery() {
    ensureUi();
    if (!panelEl) return;
    updatePanelPlacement();
    panelEl.classList.add("open");
    if (inFlight) return;
    inFlight = true;
    lastAnswer = "";
    setNotice("");
    bodyEl.className = "body";
    const useImages = includeImages;
    bodyEl.textContent = useImages ? "Menyiapkan teks dan gambar..." : "Membaca teks...";

    const payload = extractPagePayload();
    let images = ABAI_IMAGE_PICKER.imagesForRequest(
      useImages,
      collectPageImageDescriptors
    );
    if (useImages) {
      const screenshot = await capturePageScreenshot();
      if (screenshot) {
        images = [screenshot, ...images].slice(0, ABAI_IMAGE_PICKER.MAX_PAGE_IMAGES);
      }
    }
    const candidateCount = images.length;
    const sourceMeta = payload.isSelection ? "Sumber: Teks terpilih" : "Sumber: Halaman web";
    setMeta(sourceMeta);

    try {
      const res = await chrome.runtime.sendMessage({
        type: "ASK_AI",
        text: payload.text,
        pageTitle: payload.pageTitle,
        isSelection: payload.isSelection,
        images,
      });
      if (res && res.ok) {
        lastAnswer = res.answer || "";
        bodyEl.className = "body";
        bodyEl.textContent = lastAnswer;
        setNotice([res.imageWarning, res.contextWarning].filter(Boolean).join("\n"));
        const answerMeta = useImages
          ? res.imageWarning
            ? `${sourceMeta} (gambar tidak dikirim)`
            : ABAI_IMAGE_PICKER.buildImageMeta(
                sourceMeta,
                candidateCount,
                res.imageCount,
                res.imageFailed
              )
          : sourceMeta;
        setMeta(answerMeta, responseContextSuffix(res));
      } else {
        setNotice(
          [res && res.imageWarning, res && res.contextWarning].filter(Boolean).join("\n")
        );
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

  chrome.storage.local.get(
    ["studyAssistantConfig", "floatingButtonPosition", ABAI_CONTEXT.STORAGE_KEY],
    (res) => {
      applyConfig(res?.studyAssistantConfig);
      if (!contextEventSeen) {
        applyContextState(res?.[ABAI_CONTEXT.STORAGE_KEY]);
      }
      ensureUi();
      loadPosition(res?.floatingButtonPosition);
    }
  );

  window.addEventListener("blur", cancelDrag);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panelEl && panelEl.classList.contains("open")) {
      closePanel();
      if (triggerBtn) triggerBtn.focus({ preventScroll: true });
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.studyAssistantConfig) {
      applyConfig(changes.studyAssistantConfig.newValue);
      ensureUi();
    }
    if (changes.floatingButtonPosition) {
      loadPosition(changes.floatingButtonPosition.newValue);
    }
    const contextChange = changes[ABAI_CONTEXT.STORAGE_KEY];
    if (contextChange) {
      contextEventSeen = true;
      applyContextState(contextChange.newValue);
    }
  });

  window.addEventListener("resize", () => {
    if (!position) return;
    applyPosition(clampToViewport(position.left, position.top));
  });
})();
