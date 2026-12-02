import test from "node:test";
import assert from "node:assert/strict";

function makeElement(id = "") {
  const listeners = new Map();
  const classes = new Set();
  const el = {
    id,
    textContent: "",
    className: "",
    checked: false,
    disabled: false,
    style: {},
    children: [],
    removed: false,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    async fire(type) {
      for (const fn of listeners.get(type) || []) {
        await fn({});
      }
    },
    appendChild(child) {
      el.children.push(child);
      return child;
    },
    select() {},
    remove() {
      el.removed = true;
    },
    setAttribute() {},
  };
  el.classList = {
    add(...names) {
      for (const name of names) classes.add(name);
      el.className = [...classes].join(" ");
    },
    remove(...names) {
      for (const name of names) classes.delete(name);
      el.className = [...classes].join(" ");
    },
    toggle(name, force) {
      const on = force === undefined ? !classes.has(name) : Boolean(force);
      if (on) el.classList.add(name);
      else el.classList.remove(name);
      return on;
    },
    contains(name) {
      return classes.has(name);
    },
  };
  return el;
}

function makeDocument() {
  const ids = [
    "status",
    "askBtn",
    "imageToggle",
    "notice",
    "meta",
    "answerBox",
    "copyRow",
    "copyBtn",
    "openTabBtn",
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, makeElement(id)]));
  elements.copyRow.style.display = "none";
  const body = makeElement("body");
  return {
    elements,
    body,
    getElementById(id) {
      return elements[id] || null;
    },
    createElement(tag) {
      return makeElement(tag);
    },
    execCommand() {
      return true;
    },
  };
}

function makeChrome(options = {}) {
  const storedConfig = structuredClone(options.storedConfig || {
    apiBaseUrl: "http://api.test/v1",
    apiKey: "rahasia",
    model: "model-teks",
    visionModel: "model-gambar",
    reasoningEffort: "",
    includeImages: false,
  });
  const session = structuredClone(options.sessionData || {});
  const calls = {
    localSet: [],
    sessionSet: [],
    sessionRemove: [],
    tabsCreate: [],
    extract: [],
    ask: [],
  };
  const localGetImpl = options.localGetImpl;
  let localGetCalls = 0;

  const chrome = {
    storage: {
      local: {
        async get() {
          if (localGetImpl && localGetCalls === 0) {
            localGetCalls += 1;
            return localGetImpl.promise;
          }
          return { studyAssistantConfig: structuredClone(storedConfig) };
        },
        async set(value) {
          calls.localSet.push(structuredClone(value));
          Object.assign(storedConfig, structuredClone(value.studyAssistantConfig));
        },
      },
      session: {
        async get(key) {
          return { [key]: structuredClone(session[key]) };
        },
        async set(value) {
          calls.sessionSet.push(structuredClone(value));
          if (options.sessionSetImpl) await options.sessionSetImpl();
          Object.assign(session, structuredClone(value));
        },
        async remove(key) {
          calls.sessionRemove.push(key);
          delete session[key];
        },
      },
    },
    tabs: {
      async query() {
        return [{ id: 7, title: "Demo", url: "http://example.test/" }];
      },
      async sendMessage(_id, message) {
        calls.extract.push(structuredClone(message));
        return options.extractResponse ?? {
          text: "Teks halaman",
          pageTitle: "Demo",
          isSelection: false,
          images: [],
        };
      },
      async create(value) {
        calls.tabsCreate.push(structuredClone(value));
      },
    },
    runtime: {
      async sendMessage(message) {
        calls.ask.push(structuredClone(message));
        return options.runtimeResponse ?? {
          ok: true,
          answer: "Jawaban",
          imageCount: 0,
          imageFailed: 0,
        };
      },
      getURL(path) {
        return `chrome-extension://test/${path}`;
      },
    },
  };

  return { chrome, calls, storedConfig, session };
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function loadPopup(options = {}) {
  const doc = makeDocument();
  const env = makeChrome(options);
  globalThis.document = doc;
  globalThis.chrome = env.chrome;
  await import(`../src/popup.js?case=${options.name || Date.now()}`);
  return { doc, env };
}

function cleanup() {
  delete globalThis.document;
  delete globalThis.chrome;
}

test("toggle gambar sebelum init tidak menimpa setelan API", async () => {
  let resolveGet;
  const gate = new Promise((resolve) => {
    resolveGet = resolve;
  });
  const { doc, env } = await loadPopup({
    name: "toggle-race",
    localGetImpl: { promise: gate },
  });

  assert.equal(doc.elements.imageToggle.disabled, true);
  doc.elements.imageToggle.checked = true;
  await doc.elements.imageToggle.fire("change");
  await flush();
  assert.equal(env.calls.localSet.length, 0);

  resolveGet({ studyAssistantConfig: structuredClone(env.storedConfig) });
  await flush();
  assert.equal(doc.elements.imageToggle.disabled, false);

  doc.elements.imageToggle.checked = true;
  await doc.elements.imageToggle.fire("change");
  await flush();
  assert.equal(env.calls.localSet.length, 1);
  assert.equal(env.calls.localSet[0].studyAssistantConfig.apiKey, "rahasia");
  assert.equal(env.calls.localSet[0].studyAssistantConfig.includeImages, true);

  cleanup();
});

test("init gagal membaca config tetap memulihkan jawaban terakhir", async () => {
  const onUnhandled = () => {};
  process.on("unhandledRejection", onUnhandled);
  try {
    const { doc } = await loadPopup({
      name: "init-fail",
      localGetImpl: { promise: Promise.reject(new Error("storage error")) },
      sessionData: {
        studyAssistantLastAnswer: {
          answer: "Jawaban lama",
          meta: "Sumber: Halaman web",
          notice: "",
        },
      },
    });
    await flush();
    assert.match(doc.elements.status.textContent, /Gagal membaca pengaturan/);
    assert.equal(doc.elements.answerBox.textContent, "Jawaban lama");
    assert.equal(doc.elements.imageToggle.disabled, false);
  } finally {
    process.off("unhandledRejection", onUnhandled);
    cleanup();
  }
});

test("permintaan baru menghapus jawaban terakhir yang lama", async () => {
  const { doc, env } = await loadPopup({
    name: "clear-old-answer",
    sessionData: {
      studyAssistantLastAnswer: {
        answer: "Jawaban lama",
        meta: "Sumber: Halaman web",
        notice: "",
      },
    },
    runtimeResponse: { ok: false, error: "Gagal" },
  });
  await flush();
  assert.equal(doc.elements.answerBox.textContent, "Jawaban lama");

  await doc.elements.askBtn.fire("click");
  await flush();
  assert.ok(env.calls.sessionRemove.includes("studyAssistantLastAnswer"));
  assert.equal(env.session.studyAssistantLastAnswer, undefined);

  cleanup();
});

test("jawaban dari tab lain tidak dipulihkan", async () => {
  const { doc } = await loadPopup({
    name: "restore-other-tab",
    sessionData: {
      studyAssistantLastAnswer: {
        answer: "Jawaban tab lain",
        meta: "Sumber: Halaman web",
        notice: "",
        tabId: 99,
        pageUrl: "http://example.test/",
      },
    },
  });
  await flush();
  assert.equal(doc.elements.answerBox.textContent, "");
  assert.equal(doc.elements.copyRow.style.display, "none");

  cleanup();
});

test("jawaban dari tab dan halaman yang sama dipulihkan", async () => {
  const { doc } = await loadPopup({
    name: "restore-same-tab",
    sessionData: {
      studyAssistantLastAnswer: {
        answer: "Jawaban halaman ini",
        meta: "Sumber: Halaman web + 1 gambar",
        notice: "",
        tabId: 7,
        pageUrl: "http://example.test/",
      },
    },
  });
  await flush();
  assert.equal(doc.elements.answerBox.textContent, "Jawaban halaman ini");
  assert.equal(doc.elements.copyRow.style.display, "flex");

  cleanup();
});

test("tombol salin muncul setelah jawaban tersimpan", async () => {
  let resolveSet;
  const gate = new Promise((resolve) => {
    resolveSet = resolve;
  });
  const { doc } = await loadPopup({
    name: "save-before-show",
    sessionSetImpl: () => gate,
  });
  await flush();

  const askPromise = doc.elements.askBtn.fire("click");
  await flush();
  assert.equal(doc.elements.copyRow.style.display, "none");

  resolveSet();
  await askPromise;
  assert.equal(doc.elements.copyRow.style.display, "flex");

  cleanup();
});
