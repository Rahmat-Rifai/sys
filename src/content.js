(() => {
  if (window.__asistenBelajarAiLoaded) {
    return;
  }
  window.__asistenBelajarAiLoaded = true;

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

  function isElementHidden(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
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

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "EXTRACT_PAGE_TEXT") {
      const payload = extractPagePayload();
      if (message.includeImages === true) {
        payload.images = ABAI_IMAGE_PICKER.imagesForRequest(true, collectPageImageDescriptors);
      }
      sendResponse(payload);
    }
    return false;
  });
})();
