# Image Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tambahkan mode opsional `Sertakan gambar` yang mengumpulkan `<img>` dari halaman, mengompresnya, dan mengirimnya bersama teks ke model vision. Default tetap teks saja.

**Architecture:** Content script mengumpulkan kandidat gambar dari DOM dan mengirim metadata ke background. Background memilih maksimal 4 gambar, fetch/kompres di service worker, lalu `buildStudyMessages` menyusun content array OpenAI vision. Config `includeImages` disimpan seperti `buttonStyle`.

**Tech Stack:** Chrome MV3, vanilla JS, `node:test`, OffscreenCanvas/createImageBitmap di service worker.

**Spec:** `docs/superpowers/specs/2026-12-02-image-mode-design.md`

## Global Constraints

- `includeImages` default `false`; config lama otomatis `false`.
- Maksimal 4 gambar per request.
- Kandidat minimal 100x100 px dan luas 20.000 px; maksimal 20 kandidat dari content script.
- Source maksimal 8MB; JPEG maksimal 350KB; PNG maksimal 400KB.
- Sisi terpanjang maksimal 1280px; JPEG quality 0.82, fallback 1024/0.75 lalu 768/0.7.
- Total semua data URL maksimal 1.200.000 karakter.
- PNG dipakai hanya jika source PNG, luas <= 1,5MP, dan hasil PNG <= 400KB.
- Latar putih untuk JPEG agar transparansi tidak jadi hitam.
- URL hanya `http:`, `https:`, atau `data:image/`; host private/local ditolak.
- Popup tetap teks saja.
- Tidak ada permission, dependensi, atau build step baru.
- Kunci `studyAssistantConfig` dan `floatingButtonPosition` tidak berubah.
- Versi manifest naik ke `1.3.0`.
- Tidak ada em dash di teks UI baru.
- Panel 320px tetap muat dan toggle baru tidak menutupi tombol lain.

## Review Focus

- Toggle mati tidak boleh fetch atau mengirim gambar sama sekali. Test: Task 5 memastikan `runStudyQuery` hanya mengumpulkan gambar saat `includeImages` true.
- Logo, ikon kecil, tracking pixel, dan gambar header/footer/nav tidak boleh ikut. Test: Task 2 `selectCandidates` + Task 5 filter DOM.
- Foto besar atau data URI raksasa tidak boleh memblokir request. Test: Task 2 batas kandidat + Task 4 batas source/total.
- Diagram PNG transparan harus tetap tajam dan tidak berlatar hitam. Test: Task 4 memilih PNG untuk diagram dan mengisi latar putih sebelum JPEG.
- Model tanpa vision harus memberi error yang jelas, bukan jawaban kosong. Test: Task 4 menambahkan petunjuk error 400/422 saat ada gambar.
- Toggle baru di 320px tidak boleh memotong tombol `Baca ulang`. Test: Task 6 screenshot 320px.

---

### Task 1: Config `includeImages`

**Files:**
- Modify: `src/core/config.js`
- Test: `tests/config.test.js`

**Interfaces:**
- Consumes: tidak ada.
- Produces: `DEFAULT_CONFIG.includeImages === false`; `normalizeConfig(raw).includeImages` selalu boolean; `mergeConfig` mempertahankannya.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `tests/config.test.js`:

```js
test("includeImages default mati", () => {
  assert.equal(DEFAULT_CONFIG.includeImages, false);
  assert.equal(normalizeConfig({}).includeImages, false);
});

test("includeImages true dipertahankan dan nilai lain jadi false", () => {
  assert.equal(normalizeConfig({ includeImages: true }).includeImages, true);
  assert.equal(normalizeConfig({ includeImages: "true" }).includeImages, false);
  assert.equal(normalizeConfig({ includeImages: 1 }).includeImages, false);
});

test("mergeConfig mempertahankan includeImages saat form disimpan", () => {
  const stored = normalizeConfig({ includeImages: true, apiKey: "lama" });
  const merged = mergeConfig(stored, { apiKey: "baru" });
  assert.equal(merged.includeImages, true);
  assert.equal(merged.apiKey, "baru");
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: tiga test baru FAIL karena `includeImages` belum ada.

- [ ] **Step 3: Implementasi**

Di `src/core/config.js`:

1. Tambahkan `includeImages: false` ke `DEFAULT_CONFIG`.
2. Di `normalizeConfig`, hitung:
   ```js
   const includeImages =
     typeof input.includeImages === "boolean"
       ? input.includeImages
       : DEFAULT_CONFIG.includeImages;
   ```
3. Sertakan `includeImages` di objek hasil.

- [ ] **Step 4: Jalankan test**

Run: `npm test && node --check src/core/config.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/config.js tests/config.test.js
git commit -m "feat: config includeImages default mati"
```

---

### Task 2: Helper pemilihan dan ukuran gambar

**Files:**
- Create: `src/core/images.js`
- Test: `tests/images.test.js`

**Interfaces:**
- Consumes: tidak ada.
- Produces:
  - `MAX_IMAGES = 4`, `MAX_SOURCE_BYTES`, `MAX_IMAGE_BYTES`, `MAX_PNG_BYTES`, `MAX_TOTAL_DATA_URL_CHARS`.
  - `fitWithin(width, height, maxSide) -> { width, height }`.
  - `selectCandidates(candidates, max = MAX_IMAGES) -> candidate[]`; candidate `{ url, label, width, height, inMain }`.
  - `compressionSteps() -> [{ maxSide, quality }, ...]`.

- [ ] **Step 1: Tulis test yang gagal**

Buat `tests/images.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_IMAGES,
  fitWithin,
  selectCandidates,
  compressionSteps,
} from "../src/core/images.js";

test("fitWithin memperkecil tanpa memperbesar", () => {
  assert.deepEqual(fitWithin(2000, 1000, 1280), { width: 1280, height: 640 });
  assert.deepEqual(fitWithin(400, 300, 1280), { width: 400, height: 300 });
  assert.deepEqual(fitWithin(1000, 2000, 1280), { width: 640, height: 1280 });
});

test("compressionSteps memakai urutan yang disepakati", () => {
  assert.deepEqual(compressionSteps(), [
    { maxSide: 1280, quality: 0.82 },
    { maxSide: 1024, quality: 0.75 },
    { maxSide: 768, quality: 0.7 },
  ]);
});

test("selectCandidates membuang kecil, duplikat, scheme asing, dan host private", () => {
  const base = { width: 800, height: 600, label: "", inMain: false };
  const result = selectCandidates(
    [
      { ...base, url: "https://contoh.test/1.png" },
      { ...base, url: "https://contoh.test/1.png" },
      { ...base, url: "https://contoh.test/kecil.png", width: 50, height: 50 },
      { ...base, url: "file:///tmp/a.png" },
      { ...base, url: "http://127.0.0.1/a.png" },
      { ...base, url: "http://192.168.1.2/a.png" },
      { ...base, url: "http://contoh.test/2.jpg", inMain: true },
      { ...base, url: "data:image/png;base64,AAAA" },
    ],
    MAX_IMAGES
  );
  assert.deepEqual(
    result.map((item) => item.url),
    ["http://contoh.test/2.jpg", "https://contoh.test/1.png", "data:image/png;base64,AAAA"]
  );
});

test("selectCandidates membatasi jumlah gambar", () => {
  const items = Array.from({ length: 10 }, (_, i) => ({
    url: `https://contoh.test/${i}.png`,
    label: `Gambar ${i}`,
    width: 800,
    height: 600,
    inMain: true,
  }));
  assert.equal(selectCandidates(items).length, MAX_IMAGES);
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test images FAIL karena modul belum ada.

- [ ] **Step 3: Implementasi `src/core/images.js`**

Buat modul ESM dengan konstanta:

```js
export const MAX_IMAGES = 4;
export const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 350 * 1024;
export const MAX_PNG_BYTES = 400 * 1024;
export const MAX_TOTAL_DATA_URL_CHARS = 1_200_000;
```

`fitWithin` memakai skala `Math.min(1, maxSide / Math.max(width, height))`, lalu `Math.max(1, Math.round(...))`.

`compressionSteps()` mengembalikan salinan array `[1280/0.82, 1024/0.75, 768/0.7]`.

`selectCandidates`:
1. Filter `typeof url === "string"` dan scheme `^(https?:|data:image\/)`, case-insensitive.
2. Tolak data URL lebih dari 2.000.000 karakter.
3. Tolak hostname `localhost`, `127.*`, `10.*`, `192.168.*`, `172.16-31.*`, `[::1]`, `0.0.0.0`, dan `*.local`.
4. Filter `width >= 100`, `height >= 100`, `width * height >= 20000`.
5. Buang URL duplikat.
6. Urutkan `inMain` dulu, lalu indeks asli.
7. `slice(0, max)`.

- [ ] **Step 4: Jalankan test**

Run: `npm test && node --check src/core/images.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/images.js tests/images.test.js
git commit -m "feat: helper pemilihan gambar"
```

---

### Task 3: Pesan vision di extractor

**Files:**
- Modify: `src/core/extractor.js`
- Test: `tests/extractor.test.js`

**Interfaces:**
- Consumes: gambar `{ dataUrl: string, label: string }`.
- Produces: `buildStudyMessages(config, text, pageTitle = "", isSelection = false, images = [])`; tanpa gambar `content` tetap string, dengan gambar `content` berupa array `{type:"text"|"image_url"}`.

- [ ] **Step 1: Tulis test yang gagal**

Buat `tests/extractor.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { buildStudyMessages } from "../src/core/extractor.js";

const config = { systemPrompt: "Prompt uji" };

test("tanpa gambar content tetap string", () => {
  const messages = buildStudyMessages(config, "Teks halaman", "Halaman", false);
  assert.equal(messages[0].content, "Prompt uji");
  assert.equal(typeof messages[1].content, "string");
  assert.match(messages[1].content, /Teks halaman/);
});

test("dengan gambar content menjadi array teks dan image_url", () => {
  const messages = buildStudyMessages(config, "Teks halaman", "Halaman", false, [
    { dataUrl: "data:image/png;base64,AAAA", label: "Diagram menara" },
    { dataUrl: "data:image/jpeg;base64,BBBB", label: "" },
  ]);
  const content = messages[1].content;
  assert.ok(Array.isArray(content));
  assert.equal(content[0].type, "text");
  assert.match(content[0].text, /Teks halaman/);
  assert.equal(content[1].text, "Gambar 1: Diagram menara");
  assert.deepEqual(content[2], {
    type: "image_url",
    image_url: { url: "data:image/png;base64,AAAA", detail: "high" },
  });
  assert.equal(content[3].text, "Gambar 2: Gambar 2");
  assert.equal(content[4].image_url.url, "data:image/jpeg;base64,BBBB");
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test extractor FAIL karena parameter gambar belum didukung.

- [ ] **Step 3: Implementasi**

Di `src/core/extractor.js`, ubah signature `buildStudyMessages` dan susun:

```js
const textContent = `${header}\n\n${String(extractedText ?? "").trim()}`;
const userContent =
  images.length === 0
    ? textContent
    : [
        { type: "text", text: textContent },
        ...images.flatMap((image, index) => [
          { type: "text", text: `Gambar ${index + 1}: ${image.label || `Gambar ${index + 1}`}` },
          { type: "image_url", image_url: { url: image.dataUrl, detail: "high" } },
        ]),
      ];
```

Kembalikan `[{ role: "system", content: systemPrompt }, { role: "user", content: userContent }]`.

- [ ] **Step 4: Jalankan test**

Run: `npm test && node --check src/core/extractor.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/extractor.js tests/extractor.test.js
git commit -m "feat: pesan vision di extractor"
```

---

### Task 4: Pipeline kompresi di background

**Files:**
- Modify: `src/core/images.js`
- Modify: `src/background.js`
- Test: `tests/images.test.js`, `tests/static.test.js`

**Interfaces:**
- Consumes: Task 2 helpers, Task 3 `buildStudyMessages`.
- Produces:
  - `prepareImages(candidates, deps = {}) -> Promise<{ images: {dataUrl,label}[], failed: number }>`.
  - `ASK_AI` menerima `message.images` dan membalas `{ ok, answer, imageCount, imageFailed }`.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `tests/images.test.js`:

```js
import { MAX_SOURCE_BYTES, prepareImages } from "../src/core/images.js";

function fakeBlob(type = "image/png", size = 1000) {
  return { type, size, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
}

function fakeResponse(blob) {
  return { ok: true, headers: { get: () => blob.type }, blob: async () => blob };
}

function fakeCanvasClass(pngSize = 1000, jpegSize = 1000) {
  return class {
    constructor(width, height) {
      this.width = width;
      this.height = height;
    }
    getContext() {
      return { fillStyle: "", fillRect() {}, drawImage() {}, imageSmoothingEnabled: false, imageSmoothingQuality: "" };
    }
    async convertToBlob({ type }) {
      return fakeBlob(type, type === "image/png" ? pngSize : jpegSize);
    }
  };
}

const bitmap = { width: 2000, height: 1000, close() {} };

test("prepareImages melewati gambar gagal dan memakai PNG untuk diagram", async () => {
  const result = await prepareImages(
    [
      { url: "https://contoh.test/a.png", label: "Diagram", width: 800, height: 400, inMain: true },
      { url: "https://contoh.test/b.png", label: "Gagal", width: 800, height: 400, inMain: true },
    ],
    {
      fetchImpl: async (url) => {
        if (url.endsWith("b.png")) throw new Error("gagal");
        return fakeResponse(fakeBlob());
      },
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(1000, 1000),
      toDataUrlImpl: async (blob) => `data:${blob.type};base64,AAAA`,
    }
  );
  assert.equal(result.images.length, 1);
  assert.equal(result.images[0].label, "Diagram");
  assert.match(result.images[0].dataUrl, /^data:image\/png/);
  assert.equal(result.failed, 1);
});

test("prepareImages memakai JPEG saat PNG terlalu besar", async () => {
  const result = await prepareImages(
    [{ url: "https://contoh.test/a.png", label: "Foto", width: 800, height: 400, inMain: true }],
    {
      fetchImpl: async () => fakeResponse(fakeBlob()),
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(5000, 1000),
      toDataUrlImpl: async (blob) => `data:${blob.type};base64,AAAA`,
    }
  );
  assert.equal(result.images.length, 1);
  assert.match(result.images[0].dataUrl, /^data:image\/jpeg/);
});

test("prepareImages melewati source di atas 8MB", async () => {
  const result = await prepareImages(
    [{ url: "https://contoh.test/a.png", label: "Besar", width: 800, height: 400, inMain: true }],
    {
      fetchImpl: async () => fakeResponse(fakeBlob("image/png", MAX_SOURCE_BYTES + 1)),
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(),
      toDataUrlImpl: async () => "data:image/png;base64,AAAA",
    }
  );
  assert.equal(result.images.length, 0);
  assert.equal(result.failed, 1);
});
```

Tambahkan ke `tests/static.test.js`:

```js
test("background menyiapkan gambar sebelum memanggil model", () => {
  assert.match(background, /prepareImages/);
  assert.match(background, /prepared\.images/);
  assert.match(background, /imageCount/);
  assert.match(background, /tidak mendukung gambar/);
});
```

Tambahkan `const background = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");` di atas `tests/static.test.js`.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test `prepareImages` dan background FAIL.

- [ ] **Step 3: Implementasi `prepareImages`**

Di `src/core/images.js`, tambahkan:

1. `blobToDataUrl(blob)`: `arrayBuffer()` lalu base64 per chunk 0x8000 dengan `btoa`.
2. `renderBlob(bitmap, maxSide, OffscreenCanvasImpl, type, quality)`:
   - `fitWithin`, buat canvas, isi `#FFFFFF`, set `imageSmoothingQuality = "high"`, `drawImage`, `convertToBlob`.
3. `prepareImages(candidates, deps = {})`:
   - `deps.fetchImpl || fetch`, `deps.createImageBitmapImpl || createImageBitmap`, `deps.OffscreenCanvasImpl || OffscreenCanvas`, `deps.toDataUrlImpl || blobToDataUrl`, timeout 10 detik.
   - `selectCandidates(candidates)`.
   - Untuk tiap kandidat: fetch `credentials:"include"`, cek `ok`, content-type `image/*`, blob <= `MAX_SOURCE_BYTES`, decode, coba PNG bila source PNG dan luas <= 1,5MP dan hasil <= `MAX_PNG_BYTES`, jika tidak iterate `compressionSteps()` sampai blob <= `MAX_IMAGE_BYTES`.
   - Konversi ke data URL, hentikan bila total karakter melewati `MAX_TOTAL_DATA_URL_CHARS`.
   - `bitmap.close?.()` di `finally`; kegagalan menambah `failed`.
   - Return `{ images, failed }`.

Di `src/background.js`:

1. `import { prepareImages } from "./core/images.js";`
2. Sebelum `buildStudyMessages`, panggil:
   ```js
   const prepared = Array.isArray(message.images) && message.images.length > 0
     ? await prepareImages(message.images)
     : { images: [], failed: 0 };
   ```
3. Kirim `prepared.images` sebagai argumen kelima `buildStudyMessages`.
4. Di `sendResponse` sukses sertakan `imageCount: prepared.images.length` dan `imageFailed: prepared.failed`.
5. Di catch, bila `prepared.images.length > 0` dan error cocok `/API error \((400|422)\)/`, tambahkan `" Model ini sepertinya tidak mendukung gambar. Pilih model vision di Pengaturan."`.

- [ ] **Step 4: Jalankan test**

Run: `npm test && node --check src/core/images.js && node --check src/background.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/images.js src/background.js tests/images.test.js tests/static.test.js
git commit -m "feat: kompres dan kirim gambar dari background"
```

---

### Task 5: Toggle dan koleksi gambar di panel

**Files:**
- Modify: `src/content.js`
- Test: `tests/static.test.js`

**Interfaces:**
- Consumes: `includeImages` dari config, `imageCount`/`imageFailed` dari background.
- Produces: `collectPageImages() -> candidate[]`; pesan `ASK_AI` membawa field `images`; checkbox `Sertakan gambar`.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `tests/static.test.js`:

```js
test("panel punya toggle gambar dan hanya mengumpulkan saat aktif", () => {
  assert.match(content, /includeImages/);
  assert.match(content, /Sertakan gambar/);
  assert.match(content, /querySelectorAll\("img"\)/);
  assert.match(content, /naturalWidth/);
  assert.match(content, /figcaption/);
  assert.match(content, /Menyiapkan teks dan gambar/);
  assert.match(content, /imageCount/);
  assert.match(content, /images,/);
});

test("gambar dari header/footer/nav/aside dilewati", () => {
  assert.match(content, /header, footer, nav, aside/);
  assert.match(content, /article, main, \[role='main'\]/);
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: dua test baru FAIL.

- [ ] **Step 3: Implementasi**

Di `src/content.js`:

1. Tambahkan `let includeImages = false;` dan `let imageToggleEl = null;`.
2. Di `applyConfig`, set `includeImages = cfg.includeImages === true;` lalu sinkronkan checkbox bila ada.
3. Buat `onImageToggleChange` mengikuti pola `onTransparentToggleChange`: update `includeImages`, simpan `{ ...current, includeImages }`.
4. Buat `collectPageImages()`:
   - Loop `document.querySelectorAll("img")`, maksimal 20 kandidat.
   - Ambil `img.currentSrc || img.src`; filter scheme seperti Task 2; data URL > 2.000.000 karakter dilewati.
   - Filter `naturalWidth >= 100`, `naturalHeight >= 100`, luas >= 20.000, `isElementHidden`, dan `getBoundingClientRect()` minimal 80x80.
   - `inMain = Boolean(img.closest("article, main, [role='main']"))`.
   - Bila tidak `inMain` dan `img.closest("header, footer, nav, aside")`, lewati.
   - Dedupe URL.
   - Label dari `figcaption` di `closest("figure")`, lalu `alt`, potong 120 karakter.
   - Return `{ url, label, width, height, inMain }`.
5. Di `ensureUi`, buat checkbox `imageToggleEl` dengan label `Sertakan gambar`, tambahkan ke footer sebelum tombol retry.
6. Di `runStudyQuery`:
   - `const images = includeImages ? collectPageImages() : [];`
   - Loading text: `includeImages ? "Menyiapkan teks dan gambar..." : "Membaca teks..."`.
   - Kirim `images` di `chrome.runtime.sendMessage`.
   - Setelah sukses, bila `includeImages`, set meta:
     - `imageCount > 0`: `${base} + ${imageCount} gambar`
     - else: `${base} (gambar tidak tersedia)`
7. Jangan mengubah perilaku teks saja saat toggle mati.

- [ ] **Step 4: Jalankan test**

Run: `npm test && node --check src/content.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add src/content.js tests/static.test.js
git commit -m "feat: toggle dan koleksi gambar di panel"
```

---

### Task 6: Versi, verifikasi integrasi, paket

**Files:**
- Modify: `manifest.json`
- Modify: `tests/static.test.js`
- Package: `~/Downloads/asisten-belajar-ai.zip`

**Interfaces:**
- Consumes: semua task sebelumnya.
- Produces: manifest `1.3.0`, hasil integrasi kompresi, screenshot panel 320/1280, zip final.

- [ ] **Step 1: Tulis test versi**

Ubah test versi di `tests/static.test.js` menjadi:

```js
test("versi manifest 1.3.0", () => {
  assert.equal(manifest.version, "1.3.0");
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test versi FAIL.

- [ ] **Step 3: Implementasi**

Ubah `manifest.json` `version` menjadi `1.3.0`.

- [ ] **Step 4: Jalankan seluruh test dan cek sintaks**

Run:

```bash
npm test
node --check src/content.js
node --check src/background.js
node --check src/core/config.js
node --check src/core/extractor.js
node --check src/core/images.js
```

Expected: semua PASS.

- [ ] **Step 5: Verifikasi kompresi nyata di Chrome headless**

Buat direktori sementara `/tmp/opencode/image-mode-check`. Buat dua gambar dengan PIL:

- `diagram.png` 900x400, latar putih, teks hitam besar, beberapa garis.
- `foto.jpg` 1600x1200, gradien/isi berwarna.

Buat `index.html`:

```html
<!doctype html>
<meta charset="utf-8">
<script type="module">
import { prepareImages } from "/src/core/images.js";
const result = await prepareImages([
  { url: "/diagram.png", label: "Diagram", width: 900, height: 400, inMain: true },
  { url: "/foto.jpg", label: "Foto", width: 1600, height: 1200, inMain: true },
]);
await fetch(`/log?count=${result.images.length}&failed=${result.failed}&first=${encodeURIComponent(result.images[0]?.dataUrl.slice(0, 30) || "")}&chars=${result.images.reduce((n, i) => n + i.dataUrl.length, 0)}`);
</script>
```

Serve direktori itu dan `src/core/images.js` dengan `python3 -m http.server`. Jalankan Chrome headless, baca log server. Expected: `count=2`, `failed=0`, `first=data:image/png`, `chars` < 1.200.000. Jika `first` bukan PNG, periksa apakah PNG hasil > 400KB.

- [ ] **Step 6: Verifikasi panel 320px dan 1280px**

Pakai fixture mock yang sudah ada (atau buat baru) dengan `includeImages: true`, dua `<img>` 400x300, dan mock `chrome.runtime.sendMessage` yang mencatat `message.images.length`. Screenshot panel di 320px dan 1280px. Periksa:

- Toggle `Sertakan gambar` terlihat dan tidak menutupi `Baca ulang`.
- Panel tidak terpotong.
- Pesan `ASK_AI` membawa 2 gambar saat toggle aktif.
- Saat `includeImages: false`, pesan tidak membawa gambar.

- [ ] **Step 7: Buat zip dan kirim ke HP**

```bash
cd ~/Projects/asisten-belajar-ai
rm -f ~/Downloads/asisten-belajar-ai.zip
python3 - <<'PY'
import os, zipfile
root = os.getcwd()
files = ["manifest.json", "options.html", "popup.html"]
for d in ["icons", "src"]:
    for dirpath, _, filenames in os.walk(os.path.join(root, d)):
        for f in filenames:
            files.append(os.path.relpath(os.path.join(dirpath, f), root))
out = os.path.expanduser("~/Downloads/asisten-belajar-ai.zip")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in sorted(files):
        z.write(os.path.join(root, rel), rel)
print(out)
PY
adb push ~/Downloads/asisten-belajar-ai.zip /sdcard/Download/asisten-belajar-ai.zip
```

Verifikasi `unzip -l` tidak memuat `tests/`, `docs/`, `.git`, atau `package.json`; manifest di zip `1.3.0`.

- [ ] **Step 8: Commit**

```bash
git add manifest.json tests/static.test.js
git commit -m "chore: versi 1.3.0 mode gambar"
```

---

## Catatan eksekusi

- Task 1-5 berurutan karena berbagi `src/core/images.js` dan `src/content.js`.
- `npm test` harus hijau di setiap task.
- Verifikasi manual di HP membutuhkan model vision; jika model menolak, panel harus menampilkan pesan yang jelas.
- Zip hanya berisi file runtime, bukan test/docs.
