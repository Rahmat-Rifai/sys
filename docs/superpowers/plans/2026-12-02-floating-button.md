# Tombol Melayang Ikon + Transparan + Geser — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tombol melayang "Tanya AI" menjadi tombol bulat ikon tanpa teks, punya pilihan gaya Terlihat/Transparan di panel jawaban, dan bisa digeser dengan posisi yang diingat.

**Architecture:** Ekstensi MV3 tanpa build step. Logika murni tombol melayang (clamp posisi, deteksi drag, penempatan panel, status tampil) dipisah ke `src/core/floating-button.js` sebagai script klasik yang juga bisa diuji via Node. `src/content.js` memakai helper itu untuk drag & panel; `config.js` menyimpan opsi `buttonStyle`.

**Tech Stack:** JavaScript (ESM untuk halaman ekstensi, IIFE untuk content script), Node `node:test` untuk unit test, Chrome Extensions MV3.

**Spec:** `docs/superpowers/specs/2026-12-02-floating-button-design.md`

## Global Constraints

- Manifest tetap MV3, permission tetap `["storage", "activeTab"]`; host permissions tidak berubah.
- Tidak menambah dependency runtime maupun build step. Dev dependency: tidak ada (test pakai `node --test`).
- Kunci storage: config tetap `studyAssistantConfig`; posisi baru `floatingButtonPosition` berisi `{ left, top }`.
- Nilai `buttonStyle` hanya `"visible"` atau `"transparent"`; default `"visible"`.
- Kontrol gaya tombol ada di **panel jawaban** (setelah tombol ditekan), bukan di halaman Pengaturan: checkbox `#transparentToggle` berlabel "Tombol transparan".
- Teks tombol "Tanya AI" dihapus dari tampilan; label aksesibilitas tetap `aria-label="Tanya AI"`.
- Ambang drag: 6 px (Euclidean).
- Versi manifest naik ke `1.1.0`.

## Review Focus

- **Klik vs geser:** klik pelan dengan gerakan kecil harus tetap membuka panel, bukan menggeser tombol. Diuji di `tests/floating-button.test.js` lewat `isDrag`.
- **Posisi di luar layar:** setelah window diperkecil atau posisi lama dimuat di layar lebih kecil, tombol harus tetap terjangkau. Diuji lewat `clampPosition`.
- **Panel terpotong:** tombol di dekat tepi atas/kiri/kanan harus membuka panel ke arah yang muat. Diuji lewat `choosePanelPlacement`.
- **Prioritas sembunyi total:** `showFloatingButton=false` harus menang atas `buttonStyle` apa pun (tombol `display:none`, tidak bisa diklik). Diuji lewat `resolveButtonState`.
- **Drag di layar sentuh:** `touch-action: none` pada tombol agar menggeser tidak ikut men-scroll halaman (dicek statis di `tests/static.test.js`).

---

### Task 1: Helper tombol melayang + test runner

**Files:**
- Create: `package.json`
- Create: `src/core/floating-button.js`
- Create: `tests/floating-button.test.js`

**Interfaces:**
- Consumes: tidak ada.
- Produces (global `ABAI_FLOATING_BUTTON` saat dimuat sebagai script klasik di Chrome; di Node cukup `import` lalu baca `globalThis.ABAI_FLOATING_BUTTON`):
  - `DRAG_THRESHOLD_PX: 6`
  - `clamp(value: number, min: number, max: number): number`
  - `isDrag(dx: number, dy: number, threshold = DRAG_THRESHOLD_PX): boolean`
  - `clampPosition({ left, top, width, height, viewportWidth, viewportHeight, margin = 8 }): { left: number, top: number }`
  - `resolveButtonState(showFloatingButton: boolean, buttonStyle: string): "hidden"|"visible"|"transparent"`
  - `choosePanelPlacement({ triggerLeft, triggerTop, triggerWidth, triggerHeight, panelWidth, panelMaxHeight, viewportWidth, viewportHeight, gap = 10 }): { vertical: "above"|"below", align: "left"|"right", maxWidth: number }`

Aturan `choosePanelPlacement`:
- `spaceAbove = triggerTop - gap`; `spaceBelow = viewportHeight - (triggerTop + triggerHeight) - gap`.
- `vertical = spaceAbove >= panelMaxHeight || spaceAbove >= spaceBelow ? "above" : "below"`.
- `spaceLeft = triggerLeft + triggerWidth`; `spaceRight = viewportWidth - triggerLeft`.
- `align = spaceLeft >= spaceRight ? "right" : "left"` (artinya tepi panel menempel ke tepi tombol di sisi itu).
- `maxWidth = min(panelWidth, max(0, (align === "right" ? spaceLeft : spaceRight) - gap))` — tanpa lantai minimum agar panel tetap muat di viewport sempit.

- [ ] **Step 1: Tulis test yang gagal**

`tests/floating-button.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import "../src/core/floating-button.js";

const G = globalThis.ABAI_FLOATING_BUTTON;

test("clamp membatasi nilai ke rentang", () => {
  assert.equal(G.clamp(5, 0, 3), 3);
  assert.equal(G.clamp(-1, 0, 3), 0);
  assert.equal(G.clamp(2, 0, 3), 2);
});

test("isDrag memakai ambang 6 px", () => {
  assert.equal(G.isDrag(3, 4), false); // 5 px
  assert.equal(G.isDrag(5, 5), true);  // ~7.07 px
  assert.equal(G.isDrag(6, 0), false); // tepat 6 px tidak dianggap drag
});

test("clampPosition menahan tombol di dalam viewport", () => {
  const p = G.clampPosition({
    left: -50, top: 2000, width: 46, height: 46,
    viewportWidth: 1200, viewportHeight: 800,
  });
  assert.deepEqual(p, { left: 8, top: 746 });
});

test("panel di kanan bawah terbuka ke atas, rata kanan", () => {
  const p = G.choosePanelPlacement({
    triggerLeft: 1100, triggerTop: 700, triggerWidth: 46, triggerHeight: 46,
    panelWidth: 360, panelMaxHeight: 400,
    viewportWidth: 1200, viewportHeight: 800,
  });
  assert.deepEqual(p, { vertical: "above", align: "right", maxWidth: 360 });
});

test("panel di dekat atas terbuka ke bawah", () => {
  const p = G.choosePanelPlacement({
    triggerLeft: 600, triggerTop: 20, triggerWidth: 46, triggerHeight: 46,
    panelWidth: 360, panelMaxHeight: 400,
    viewportWidth: 1200, viewportHeight: 800,
  });
  assert.equal(p.vertical, "below");
});

test("panel di dekat kiri rata kiri dan lebarnya menyesuaikan", () => {
  const p = G.choosePanelPlacement({
    triggerLeft: 10, triggerTop: 400, triggerWidth: 46, triggerHeight: 46,
    panelWidth: 360, panelMaxHeight: 400,
    viewportWidth: 320, viewportHeight: 800,
  });
  assert.equal(p.align, "left");
  assert.equal(p.maxWidth, 300);
});

test("sembunyi total menang atas gaya transparan", () => {
  assert.equal(G.resolveButtonState(false, "transparent"), "hidden");
  assert.equal(G.resolveButtonState(false, "visible"), "hidden");
  assert.equal(G.resolveButtonState(true, "transparent"), "transparent");
  assert.equal(G.resolveButtonState(true, "visible"), "visible");
  assert.equal(G.resolveButtonState(true, "apa-saja"), "visible");
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node --test tests/floating-button.test.js`
Expected: FAIL — `G` undefined / `Cannot read properties of undefined`.

- [ ] **Step 3: Implementasikan `src/core/floating-button.js` dan `package.json`**

`package.json`:

```json
{
  "name": "asisten-belajar-ai",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test tests/"
  }
}
```

`src/core/floating-button.js` memakai pola UMD sederhana:

```js
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ABAI_FLOATING_BUTTON = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DRAG_THRESHOLD_PX = 6;
  function clamp(value, min, max) { /* ... */ }
  function isDrag(dx, dy, threshold = DRAG_THRESHOLD_PX) { /* ... */ }
  function clampPosition(input) { /* ... */ }
  function resolveButtonState(showFloatingButton, buttonStyle) { /* ... */ }
  function choosePanelPlacement(input) { /* ... */ }
  return {
    DRAG_THRESHOLD_PX, clamp, isDrag, clampPosition,
    resolveButtonState, choosePanelPlacement,
  };
});
```

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `npm test`
Expected: 7 test PASS.

- [ ] **Step 5: Commit**

```bash
git add package.json src/core/floating-button.js tests/floating-button.test.js
git commit -m "feat: helper tombol melayang + test"
```

---

### Task 2: Opsi `buttonStyle` di config

**Files:**
- Modify: `src/core/config.js`
- Create: `tests/config.test.js`

**Interfaces:**
- Consumes: `DEFAULT_CONFIG`, `normalizeConfig` yang sudah ada.
- Produces: `DEFAULT_CONFIG.buttonStyle === "visible"`; `normalizeConfig(raw).buttonStyle` bernilai `"visible"` atau `"transparent"` (nilai tak dikenal → `"visible"`). Field lain tidak berubah.

- [ ] **Step 1: Tulis test yang gagal**

`tests/config.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, normalizeConfig } from "../src/core/config.js";

test("buttonStyle default terlihat", () => {
  assert.equal(DEFAULT_CONFIG.buttonStyle, "visible");
  assert.equal(normalizeConfig({}).buttonStyle, "visible");
});

test("buttonStyle transparan dipertahankan", () => {
  assert.equal(normalizeConfig({ buttonStyle: "transparent" }).buttonStyle, "transparent");
});

test("buttonStyle tak dikenal jatuh ke visible", () => {
  assert.equal(normalizeConfig({ buttonStyle: "ghost" }).buttonStyle, "visible");
  assert.equal(normalizeConfig({ buttonStyle: 42 }).buttonStyle, "visible");
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `node --test tests/config.test.js`
Expected: FAIL — `buttonStyle` undefined.

- [ ] **Step 3: Implementasi**

Di `src/core/config.js`: tambah `buttonStyle: "visible"` ke `DEFAULT_CONFIG`; definisikan `const VALID_BUTTON_STYLES = new Set(["visible", "transparent"]);`; di `normalizeConfig` baca `input.buttonStyle`, validasi, fallback `DEFAULT_CONFIG.buttonStyle`; sertakan `buttonStyle` di objek hasil. Jangan ubah validasi request.

- [ ] **Step 4: Jalankan test, pastikan lulus**

Run: `npm test`
Expected: 11 test PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/config.js tests/config.test.js
git commit -m "feat: opsi buttonStyle visible/transparent"
```

---

### Task 3: Content script — tombol ikon, transparan, drag, simpan posisi, panel adaptif

**Files:**
- Modify: `src/content.js`
- Modify: `src/options.js` (pakai `mergeConfig` agar `buttonStyle` tidak ter-reset saat menyimpan)
- Modify: `src/core/config.js` (tambah `mergeConfig`)
- Modify: `manifest.json` (tambah `src/core/floating-button.js` sebelum `src/content.js`; versi `1.1.0`)
- Modify: `tests/config.test.js` (test `mergeConfig`)
- Create: `tests/static.test.js`

**Interfaces:**
- Consumes: `globalThis.ABAI_FLOATING_BUTTON` (`clampPosition`, `isDrag`, `resolveButtonState`, `choosePanelPlacement`).
- Produces: tombol `.trigger` tanpa text node, berisi SVG; kelas `.transparent` saat gaya transparan; checkbox `#transparentToggle` di footer panel yang menyimpan `buttonStyle`; host memakai `style.left/top` bila posisi tersimpan; storage keys `studyAssistantConfig` dan `floatingButtonPosition`.

- [ ] **Step 1: Tulis test statis yang gagal**

`tests/static.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const content = readFileSync(new URL("../src/content.js", import.meta.url), "utf8");
const optionsJs = readFileSync(new URL("../src/options.js", import.meta.url), "utf8");

test("floating-button dimuat sebelum content.js", () => {
  const js = manifest.content_scripts[0].js;
  assert.ok(js.indexOf("src/core/floating-button.js") >= 0);
  assert.ok(js.indexOf("src/core/floating-button.js") < js.indexOf("src/content.js"));
});

test("versi manifest 1.1.0", () => {
  assert.equal(manifest.version, "1.1.0");
});

test("content.js memakai helper, kunci posisi, label aksesibilitas, dan touch-action", () => {
  assert.match(content, /ABAI_FLOATING_BUTTON/);
  assert.match(content, /floatingButtonPosition/);
  assert.match(content, /aria-label/);
  assert.match(content, /touch-action:\s*none/);
});

test("panel punya kontrol transparan, bukan di halaman pengaturan", () => {
  assert.match(content, /transparentToggle/);
  assert.match(content, /Tombol transparan/);
});

test("options.js memakai mergeConfig agar buttonStyle tidak hilang saat simpan", () => {
  assert.match(optionsJs, /mergeConfig/);
});
```

- [ ] **Step 2: Jalankan test, pastikan gagal**

Run: `npm test`
Expected: FAIL pada test manifest/versi/options.

- [ ] **Step 3: Implementasi `src/content.js`**

Perubahan inti (pertahankan struktur IIFE + shadow DOM yang ada):
- `triggerBtn`: hapus `textContent = "Tanya AI"`; buat SVG bintang 24×24 (`createElementNS`), `fill="currentColor"`, `aria-hidden="true"`; set `aria-label="Tanya AI"` dan `title="Tanya AI"` pada button.
- CSS `.trigger`: `width:46px; height:46px; padding:0; border-radius:50%; justify-content:center; touch-action:none;` dan `.trigger.transparent { opacity:0; }` (tetap punya pointer-events).
- State baru: `buttonStyle`, `hostEl`, `dragState`, `suppressClick`.
- `applyConfig(cfg)`: set `showFloatingButton`, `buttonStyle`, panggil `syncVisibility()`.
- `syncVisibility()`: `.hidden` bila `!showFloatingButton`; `.transparent` bila `showFloatingButton && buttonStyle === "transparent"`.
- Posisi: `loadPosition()` baca `floatingButtonPosition`, clamp via `clampPosition` dengan ukuran tombol 46; `applyPosition({left,top})` set `style.left/top` dan `style.right = "auto"`, `style.bottom = "auto"`. Bila tidak ada posisi, biarkan anchor kanan-bawah.
- Drag (Pointer Events pada trigger): `pointerdown` simpan `startX/startY`, rect host, `pointerId`, `setPointerCapture`; `pointermove` hitung dx/dy, bila `isDrag` aktifkan `dragging`, hitung target = clampPosition(left0+dx, top0+dy, 46, 46, innerWidth, innerHeight), set style; `pointerup` bila `dragging`: simpan `chrome.storage.local.set({ floatingButtonPosition: { left, top } }).catch(() => {})`, set `suppressClick = true`. Di handler `click` pada trigger: bila `suppressClick` true → reset dan return; selain itu `runStudyQuery()`.
- Panel: sebelum `panelEl.classList.add("open")`, panggil `updatePanelPlacement()` yang memakai `choosePanelPlacement` dengan `triggerBtn.getBoundingClientRect()`; set kelas `below` pada `panelEl` bila `vertical === "below"`, `align-left` bila `align === "left"`, lalu `panelEl.style.maxWidth = placement.maxWidth + "px"` dan `panelEl.style.maxHeight` sesuai ruang. CSS: `.panel { position:absolute; right:0; bottom:calc(100% + 10px); box-sizing:border-box; }`, `.panel.below { bottom:auto; top:calc(100% + 10px); }`, `.panel.align-left { right:auto; left:0; }`.
- Kontrol gaya di footer panel: checkbox `transparentToggle` + label "Tombol transparan" (sebelum tombol "Baca Ulang"). Saat dicentang: `buttonStyle = "transparent"`, panggil `syncVisibility()`, lalu simpan ke `studyAssistantConfig` (baca objek lama, spread, set `buttonStyle`, `chrome.storage.local.set(...).catch(() => {})`). Saat config berubah dari tab lain, sinkronkan `transparentToggle.checked`.
- `src/core/config.js`: tambah `mergeConfig(storedConfig, overrides)` yang melakukan `normalizeConfig({ ...stored, ...overrides })`. `src/options.js`: simpan `savedConfig` hasil `normalizeConfig` saat load, dan `readFormConfig()` memakai `mergeConfig(savedConfig, {...field form...})` supaya `buttonStyle` tidak kembali ke `"visible"` saat tombol Simpan ditekan.
- Inisialisasi: `chrome.storage.local.get([...])` memuat config + posisi; listener `onChanged` menerapkan config/posisi baru; listener `resize` meng-clamp ulang posisi yang sedang dipakai.
- Tetap jaga guard `window.__asistenBelajarAiLoaded`, pemanggilan `ensureUi()`, dan pesan `EXTRACT_PAGE_TEXT`.

- [ ] **Step 4: Jalankan test + cek sintaks**

Run: `npm test && node --check src/content.js && node --check src/core/floating-button.js`
Expected: semua PASS, tidak ada error sintaks.

- [ ] **Step 5: Commit**

```bash
git add src/content.js src/options.js src/core/config.js manifest.json tests/static.test.js tests/config.test.js
git commit -m "feat: tombol bulat ikon, mode transparan, drag + simpan posisi"
```

---

### Task 4: Verifikasi akhir + paket zip

**Files:** tidak ada file produksi baru.

**Interfaces:**
- Consumes: semua hasil Task 1–3.
- Produces: bukti test hijau dan zip ekstensi terbaru di `~/Downloads/asisten-belajar-ai.zip`.

- [ ] **Step 1: Jalankan seluruh test**

Run: `npm test`
Expected: semua test PASS, 0 fail.

- [ ] **Step 2: Cek sintaks file yang berubah**

Run: `node --check src/core/floating-button.js && node --check src/core/config.js && node --check src/content.js`
Expected: tidak ada output error.

- [ ] **Step 3: Buat zip baru (mengecualikan docs, .git, tests, package.json)**

```bash
cd ~/Projects/asisten-belajar-ai
zip -r ~/Downloads/asisten-belajar-ai.zip manifest.json icons src options.html popup.html
```

Expected: `zipinfo -1 ~/Downloads/asisten-belajar-ai.zip` tidak memuat `docs/`, `.git`, `tests/`, `package.json`, dan memuat `src/core/floating-button.js`.

- [ ] **Step 4: Commit dokumen (spec + plan yang sudah direvisi)**

```bash
git add docs/superpowers/specs/2026-12-02-floating-button-design.md docs/superpowers/plans/2026-12-02-floating-button.md
git commit -m "docs: opsi transparan dipindah ke panel tombol"
```

---

## Catatan instalasi manual

1. `chrome://extensions` → Developer mode → Load unpacked → pilih `~/Projects/asisten-belajar-ai`.
2. Klik tombol melayang → di panel, centang **"Tombol transparan"** untuk membuat tombol tak terlihat (klik tetap jalan), hapus centang untuk memunculkannya lagi.
3. Tes: klik tombol (harus buka panel), geser, reload halaman (posisi harus tetap), centang transparan (ikon hilang, klik di posisi yang sama tetap membuka panel), cabut centang "Tampilkan tombol" di popup (tidak bisa diklik).
