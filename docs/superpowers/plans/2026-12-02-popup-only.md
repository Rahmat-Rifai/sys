# Popup-Only Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove all extension UI from the page DOM and make the toolbar popup the only interface, keeping text and image answers.

**Architecture:** `src/content.js` becomes a read-only extractor that responds to `EXTRACT_PAGE_TEXT` with page text and optional selected image descriptors. `popup.html` / `src/popup.js` own the ask flow, image toggle, notice, last-answer restore, copy, and open-in-tab. The floating button helper, panel CSS, and related config are removed.

**Tech Stack:** Vanilla JavaScript, Chrome Manifest V3, `node:test`, no build step.

**Spec:** `docs/superpowers/specs/2026-12-02-popup-only-design.md`

## Global Constraints

- No new permissions and no new dependencies.
- No extension element, shadow root, style, or attribute may be added to the page DOM.
- Manifest version becomes `1.4.0`.
- Keep `studyAssistantConfig` as the storage key.
- Keep image fallback behavior from `src/core/vision.js` unchanged.
- Keep the paper-ink palette: `#F7F5F0`, `#FFFDF9`, `#1C1B18`, `#A33A1F`, `#6B665C`, `#8A8377`.
- No em dash in UI copy.

## Review Focus

- Popup reopened after closing: the last answer should still be visible from `chrome.storage.session`.
- Image toggle off: `images` must be an empty array and no image descriptors should be collected.
- Image toggle on but no eligible images: ask still succeeds with text only.
- A page that watches DOM mutations should observe no new element from the extension.
- A long answer should be readable through `answer.html` without the popup clipping it.

---

### Task 1: Content script becomes a read-only extractor

**Files:**
- Modify: `src/content.js`
- Modify: `manifest.json`
- Test: `tests/static.test.js`

**Interfaces:**
- Consumes: `ABAI_IMAGE_PICKER.isAllowedUrl`, `ABAI_IMAGE_PICKER.imagesForRequest`.
- Produces: `EXTRACT_PAGE_TEXT` request `{ type, includeImages?: boolean }`; response `{ text: string, pageTitle: string, isSelection: boolean, images?: Array<{ url, label, width, height, inMain }> }`.

- [x] **Step 1: Replace the floating/panel static tests with popup-only content tests**

In `tests/static.test.js`, remove the tests named:
`floating-button dimuat sebelum content.js`, `content.js memakai helper, kunci posisi, label aksesibilitas, dan touch-action`, `panel punya kontrol transparan...`, `panel memakai border-box...`, `drag direset...`, `header panel melipat...`, `drag yang dibatalkan...`, `tombol melayang polos...`, `panel memakai palet paper-ink...`, `panel ditutup dengan Escape...`, `panel menampilkan peringatan...`, `panel punya toggle gambar...`, `panel memakai helper pemilihan gambar...`, `panel tidak punya tombol Setelan...`, and `klik tombol saat permintaan berjalan...`.

Add:

```js
test("content script tidak memasang UI ke halaman", () => {
  assert.doesNotMatch(content, /attachShadow/);
  assert.doesNotMatch(content, /HOST_ID/);
  assert.doesNotMatch(content, /createElement\("button"\)/);
  assert.doesNotMatch(content, /style\.textContent/);
  assert.doesNotMatch(content, /chrome\.storage/);
});

test("content script mengirim teks dan gambar saat diminta", () => {
  assert.match(content, /EXTRACT_PAGE_TEXT/);
  assert.match(content, /includeImages/);
  assert.match(content, /ABAI_IMAGE_PICKER\.imagesForRequest/);
  assert.match(content, /collectPageImageDescriptors/);
  assert.match(content, /sendResponse/);
});

test("manifest tidak memuat helper tombol melayang", () => {
  const js = manifest.content_scripts[0].js;
  assert.ok(!js.includes("src/core/floating-button.js"));
  assert.ok(js.indexOf("src/core/image-picker.js") < js.indexOf("src/content.js"));
});
```

- [x] **Step 2: Run the static tests and verify they fail**

Run: `node --test tests/static.test.js`
Expected: FAIL because `src/content.js` still mounts the UI and `manifest.json` still loads `floating-button.js`.

- [x] **Step 3: Rewrite `src/content.js`**

Keep only:
- `window.__asistenBelajarAiLoaded` guard.
- `ALWAYS_SKIP_TAGS`, `OUTER_CHROME_TAGS`, `BLOCK_TAGS`.
- `isElementHidden` without the `HOST_ID` check.
- `closestBlockElement`, `extractFromContainer`, `extractPagePayload`, `imageLabel`, `collectPageImageDescriptors`.
- One listener:

```js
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
```

Remove all UI state, `HOST_ID`, shadow DOM, panel, drag, copy, notice, storage listeners, keydown, resize, and `runStudyQuery`.

- [x] **Step 4: Remove `src/core/floating-button.js` from `manifest.json` content scripts**

Keep `src/core/image-picker.js` before `src/content.js`.

- [x] **Step 5: Run the static tests and syntax check**

Run: `node --test tests/static.test.js && node --check src/content.js`
Expected: PASS, exit 0.

- [x] **Step 6: Commit**

```bash
git add src/content.js manifest.json tests/static.test.js
git commit -m "refactor: jadikan content script hanya pembaca halaman"
```

---

### Task 2: Popup owns the answer, image mode, and full-page view

**Files:**
- Modify: `popup.html`
- Modify: `src/popup.js`
- Create: `answer.html`
- Create: `src/answer.js`
- Test: `tests/static.test.js`
- Test: `tests/theme.test.js`

**Interfaces:**
- Consumes: `EXTRACT_PAGE_TEXT` response from Task 1; `ASK_AI` request `{ type, text, pageTitle, isSelection, images }`.
- Produces: session key `studyAssistantLastAnswer` with `{ answer: string, meta: string, notice: string }`; extension page `answer.html`.

- [x] **Step 1: Write failing static tests for popup-only UI**

Add to `tests/static.test.js`:

```js
test("popup punya toggle gambar dan mengirim gambar", () => {
  assert.match(popupHtml, /id="imageToggle"/);
  assert.match(popupHtml, /Sertakan gambar/);
  assert.match(popupJs, /includeImages/);
  assert.match(popupJs, /images/);
});

test("popup menampilkan peringatan gambar", () => {
  assert.match(popupHtml, /id="notice"/);
  assert.match(popupJs, /imageWarning/);
});

test("popup menyimpan dan memulihkan jawaban terakhir", () => {
  assert.match(popupJs, /chrome\.storage\.session/);
  assert.match(popupJs, /studyAssistantLastAnswer/);
});

test("popup bisa membuka jawaban di tab", () => {
  assert.match(popupHtml, /id="openTabBtn"/);
  assert.match(popupJs, /tabs\.create/);
  assert.match(popupJs, /answer\.html/);
});

test("halaman jawaban membaca session storage", () => {
  assert.match(answerHtml, /id="answer"/);
  assert.match(answerJs, /studyAssistantLastAnswer/);
  assert.match(answerJs, /chrome\.storage\.session/);
});
```

Update the test file top to read `answer.html` and `src/answer.js`.

- [x] **Step 2: Run the static tests and verify they fail**

Run: `node --test tests/static.test.js`
Expected: FAIL because the popup has no image toggle, session storage, open-tab button, or answer page.

- [x] **Step 3: Update `popup.html`**

- Remove `floatingToggle` and its label.
- Add a checkbox `id="imageToggle"` labeled `Sertakan gambar` above the answer.
- Add `<div id="notice" class="notice"></div>` and `<div id="meta" class="meta"></div>`.
- Add `openTabBtn` next to `copyBtn` inside `copyRow`.
- Add `<script src="src/core/image-picker.js"></script>` before the popup module so `ABAI_IMAGE_PICKER.buildImageMeta` is available.
- Keep the paper-ink CSS. Add `.notice` and `.meta` styles consistent with the popup.

- [x] **Step 4: Update `src/popup.js`**

- Remove `floatingToggle`.
- Read `includeImages` from config and bind `imageToggle`.
- On ask, call `chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_PAGE_TEXT", includeImages })`.
- Send `images: extracted?.images || []` to `ASK_AI`.
- Show `res.imageWarning` in `notice` and `ABAI_IMAGE_PICKER.buildImageMeta(sourceMeta, images.length, res.imageCount, res.imageFailed)` in `meta`.
- On success, save `{ answer, meta, notice }` to `chrome.storage.session` under `studyAssistantLastAnswer`.
- On `init`, restore that object and show the answer.
- `openTabBtn` calls `chrome.tabs.create({ url: chrome.runtime.getURL("answer.html") })`.

- [x] **Step 5: Create `answer.html` and `src/answer.js`**

`answer.html` renders a paper-ink page with `#meta`, `#notice`, `#answer`, `#copyBtn`, and `src/answer.js`. `answer.js` reads `studyAssistantLastAnswer` from `chrome.storage.session`, fills the elements, and copies the answer.

- [x] **Step 6: Update `tests/theme.test.js`**

Remove the `contentStyle` helper and the two panel contrast tests. Add an answer page style block and contrast checks for `body`, `.meta`, `.answer`, and `.primary` against `#FFFDF9` / `#F7F5F0`.

- [x] **Step 7: Run popup and theme tests**

Run: `node --test tests/static.test.js tests/theme.test.js`
Expected: PASS.

- [x] **Step 8: Commit**

```bash
git add popup.html src/popup.js answer.html src/answer.js tests/static.test.js tests/theme.test.js
git commit -m "feat: pindahkan jawaban dan mode gambar ke popup"
```

---

### Task 3: Remove floating-button config and dead code

**Files:**
- Modify: `src/core/config.js`
- Modify: `options.html`
- Modify: `src/options.js`
- Modify: `tests/config.test.js`
- Modify: `tests/static.test.js`
- Delete: `src/core/floating-button.js`
- Delete: `tests/floating-button.test.js`

**Interfaces:**
- Consumes: nothing.
- Produces: `DEFAULT_CONFIG` without `showFloatingButton` and `buttonStyle`; options form without the floating toggle.

- [x] **Step 1: Write failing config tests**

Replace the `buttonStyle` tests and the `mergeConfig mempertahankan buttonStyle...` test with:

```js
test("config tidak lagi menyimpan pengaturan tombol melayang", () => {
  const cfg = normalizeConfig({ showFloatingButton: false, buttonStyle: "transparent" });
  assert.equal("showFloatingButton" in cfg, false);
  assert.equal("buttonStyle" in cfg, false);
});
```

Add a static assertion:

```js
test("opsi tidak punya toggle tombol melayang", () => {
  assert.doesNotMatch(optionsHtml, /showFloatingButton/);
  assert.doesNotMatch(optionsJs, /showFloatingButton/);
});
```

- [x] **Step 2: Run the tests and verify they fail**

Run: `node --test tests/config.test.js tests/static.test.js`
Expected: FAIL because the config and options still contain the floating fields.

- [x] **Step 3: Remove the fields and dead files**

- Delete `showFloatingButton` and `buttonStyle` from `DEFAULT_CONFIG`, `normalizeConfig`, `options.html`, and `src/options.js`.
- Delete `src/core/floating-button.js` and `tests/floating-button.test.js`.
- Update the storage-key test to require `studyAssistantConfig` only; `floatingButtonPosition` is no longer read.
- Update the static test "options.js memakai mergeConfig..." to drop the buttonStyle wording.

- [x] **Step 4: Run the full test suite**

Run: `npm test`
Expected: PASS with no references to the deleted helper.

- [x] **Step 5: Commit**

```bash
git add src/core/config.js options.html src/options.js tests/config.test.js tests/static.test.js
git rm src/core/floating-button.js tests/floating-button.test.js
git commit -m "chore: hapus pengaturan dan kode tombol melayang"
```

---

### Task 4: Version, privacy, README, and store listing

**Files:**
- Modify: `manifest.json`
- Modify: `tests/static.test.js`
- Modify: `PRIVACY.md`
- Modify: `README.md`
- Modify: `store/listing.md`

**Interfaces:**
- Consumes: popup-only behavior from Tasks 1-3.
- Produces: manifest `1.4.0`; docs that match the popup-only UI.

- [x] **Step 1: Write the failing version test**

Change both manifest version assertions to `1.4.0`: the test named `versi manifest 1.4.0` and the one named `manifest memakai nama dan versi Ask AI - Baca Halaman`.

- [x] **Step 2: Run the static test and verify it fails**

Run: `node --test tests/static.test.js`
Expected: FAIL because `manifest.json` is still `1.3.4`.

- [x] **Step 3: Update version and docs**

- Bump `manifest.json` to `1.4.0`.
- README: replace the floating button/panel feature line with popup-only; remove "tombol bisa digeser" and "mode transparan".
- PRIVACY.md: add that the last answer is stored temporarily in `chrome.storage.session` and cleared when the browser closes.
- store/listing.md: remove floating-button claims; say the UI is in the toolbar popup, with image toggle and open-in-tab.

- [x] **Step 4: Run the full suite and syntax checks**

Run: `npm test`
Run: `node --check src/content.js && node --check src/popup.js && node --check src/answer.js && node --check src/options.js`
Expected: PASS, exit 0.

- [x] **Step 5: Commit**

```bash
git add manifest.json tests/static.test.js PRIVACY.md README.md store/listing.md
git commit -m "docs: sesuaikan build popup-only dan versi 1.4.0"
```

---

### Task 5: Build, browser verification, and phone handoff

**Files:**
- Build artifacts only; no source changes expected.

**Interfaces:**
- Consumes: all previous tasks.
- Produces: `asisten-belajar-ai.zip`, `asisten-belajar-ai-sys.zip`, `asisten-belajar-ai-store.zip`; verification evidence.

- [x] **Step 1: Build all three packages**

Use the existing build flow in `/tmp/opencode`: copy runtime files, replace visible `Ask AI` with `Sys` in the Sys popup/options/panel text, set the Sys manifest `name` and `action.default_title` to `Sys`, and zip with Python. The store package must contain runtime files only (no tests, README, store folder).

- [x] **Step 2: Verify package contents and versions**

Run a Python zip check that reads `manifest.json` from each archive.
Expected: Ask AI `1.4.0`, Sys `1.4.0`, both with no `floating-button.js`; store package has no `tests/`.

- [x] **Step 3: Verify no page DOM injection in Chrome for Testing**

Use `/tmp/opencode/cft/chrome-linux64/chrome` with `--load-extension` and a local demo page. After the page loads, evaluate:

```js
document.getElementById("asisten-belajar-ai-root") === null
```

Expected: `true`. Also confirm `document.querySelectorAll("*").length` is unchanged after 1 second.

- [x] **Step 4: Verify popup flow with a mock API**

Start the local mock API, set `studyAssistantConfig` to the mock endpoint, make the demo page the active tab, and open the real action popup via `chrome.action.openPopup()` from the service worker. Click `askBtn` and confirm the answer appears, the last answer survives a popup reopen, and `answer.html` shows the same answer. If headless cannot open the action popup, do this step on the phone after reinstalling.

- [x] **Step 5: Generate store screenshots**

Capture a 1280x800 screenshot of the popup UI over the demo page and save it as `store/screenshot-1.png`. Optionally capture `answer.html` as `store/screenshot-2.png`. Compose with the actual popup and answer-page screenshots, not a mockup.

- [x] **Step 6: Push personal zips to the phone and report**

Push Ask AI and Sys zips to `/sdcard/Download/`, print MD5s, and ask the user to reinstall. Do not push the store zip to the phone unless requested.
