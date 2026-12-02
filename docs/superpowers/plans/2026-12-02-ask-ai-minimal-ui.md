# Ask AI Minimal UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ganti nama yang terlihat menjadi Ask AI dan ganti seluruh UI biru/sparkle dengan sistem Paper & Ink, tanpa mengubah perilaku atau kunci penyimpanan.

**Architecture:** Perubahan terbatas pada CSS/DOM dan teks. Panel dan tombol melayang dirombak di `src/content.js`; popup dan Pengaturan memakai HTML/CSS statis. Palet dijaga oleh test kontras Node. Ikon PNG dibuat sekali dengan Python PIL. Tidak ada dependensi runtime baru.

**Tech Stack:** Chrome MV3, vanilla JS/CSS, `node:test`, Python PIL untuk aset ikon.

**Spec:** `docs/superpowers/specs/2026-12-02-ask-ai-minimal-ui-design.md`

## Global Constraints

- Palet: kertas `#F7F5F0`, permukaan `#FFFDF9`, tinta `#1C1B18`, sekunder `#6B665C`, aksen `#A33A1F`, border input `#8A8377`, error `#B42318`, sukses `#2F6B4F`.
- Tidak ada gradien, glassmorphism, sparkle, atau biru `#2563EB`/navy `#0F172A` di UI.
- Tidak ada em dash (`—`) di teks yang terlihat.
- Kunci `studyAssistantConfig` dan `floatingButtonPosition` tidak berubah.
- Versi manifest naik ke `1.2.0`.
- Perilaku drag, clamp, penempatan panel, mode transparan, dan sembunyi total tidak berubah.
- Tombol melayang 44px, tanpa teks dan tanpa ikon.
- Tidak ada dependensi, font eksternal, atau build step baru.
- Hanya tema terang.

## Review Focus

- Pengaturan dan posisi tombol lama harus tetap terbaca setelah rename. Test: Task 3 memastikan kunci storage tidak berubah.
- Panel di viewport 320px harus tetap muat dan tombol tutup terjangkau. Test: test header wrap yang sudah ada + tangkapan layar Task 5.
- Mode transparan harus tetap bisa diklik dan tidak membocorkan posisi lewat tooltip. Test: Task 1 memastikan `title` dihapus dan `aria-label` tetap ada.
- Kontras teks sekunder dan border input harus lolos ambang. Test: `tests/theme.test.js` di Task 5.
- Keyboard: `Escape` menutup panel, focus terlihat, dan listener tidak menumpuk saat UI dibangun ulang. Test: Task 1 menghitung satu listener `keydown`.

---

### Task 1: Panel dan tombol melayang

**Files:**
- Modify: `src/content.js`
- Test: `tests/static.test.js`

**Interfaces:**
- Consumes: `ABAI_FLOATING_BUTTON` yang sudah ada; tidak berubah.
- Produces: kelas CSS `.trigger`, `.panel`, `.header`, `.title`, `.header-actions`, `.mini-btn`, `.close-btn`, `.body`, `.footer`, `.mini-toggle` dengan nama yang sama; `closePanel()` internal; tidak ada API baru.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `tests/static.test.js`:

```js
test("tombol melayang polos tanpa teks atau ikon", () => {
  assert.match(content, /triggerBtn\.setAttribute\("aria-label", "Ask AI"\)/);
  assert.doesNotMatch(content, /triggerBtn\.title/);
  assert.doesNotMatch(content, /createTriggerIcon/);
  assert.doesNotMatch(content, /triggerBtn\.textContent\s*=/);
  assert.doesNotMatch(content, /M12 2\.5/);
});

test("panel memakai palet paper-ink dan focus ring", () => {
  for (const color of ["#F7F5F0", "#FFFDF9", "#1C1B18", "#A33A1F", "#6B665C", "#8A8377"]) {
    assert.ok(content.includes(color));
  }
  for (const old of ["#0F172A", "#2563EB", "#1E293B", "#334155"]) {
    assert.ok(!content.includes(old));
  }
  assert.match(content, /focus-visible/);
});

test("panel ditutup dengan Escape dan jawaban diumumkan", () => {
  assert.match(content, /event\.key === "Escape"/);
  assert.match(content, /aria-live/);
  assert.equal(content.match(/document\.addEventListener\("keydown"/g).length, 1);
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: tiga test baru FAIL; test lama tetap PASS.

- [ ] **Step 3: Implementasi CSS dan DOM**

Di `src/content.js`:

1. Ganti seluruh warna lama di blok `style.textContent` dengan palet Global Constraints.
2. `.trigger`: 44x44, latar `#1C1B18`, border `1px solid rgba(255,255,255,0.18)`, radius 50%, bayangan `0 2px 6px rgba(28,27,24,0.22)`, transisi 140ms. Hover `#2A2823`, active `scale(0.97)`, focus-visible outline `2px solid #A33A1F` offset 2px.
3. `.panel`: permukaan `#FFFDF9`, border `1px solid #E2DED3`, radius 12px, bayangan `0 6px 20px rgba(28,27,24,0.14)`, `box-sizing:border-box` dipertahankan.
4. `.header` dan `.header-actions` tetap `flex-wrap:wrap`; `.title` 13px/650, ellipsis dipertahankan.
5. `.mini-btn` dan `.close-btn`: latar transparan, teks `#4A463E`, radius 6px, hover `#F1EEE6`; tombol tutup netral, bukan merah. `.footer .mini-btn` bergaris `#8A8377`.
6. `.body` 13.5px/1.6 tinta; `.body.error` `#B42318`; `.footer` kertas + border atas; checkbox `accent-color:#A33A1F`.
7. Tambah `@media (prefers-reduced-motion: reduce)` yang mematikan transisi/transform.
8. Hapus fungsi `createTriggerIcon()` dan pemanggilnya. Jangan append teks/ikon ke `triggerBtn`.
9. `triggerBtn.setAttribute("aria-label", "Ask AI")`; hapus `triggerBtn.title`.
10. Ubah judul panel menjadi `Ask AI`, tombol retry menjadi `Baca ulang`, dan teks loading menjadi `Membaca teks...`.
11. Tambah `bodyEl.setAttribute("aria-live", "polite")`.
12. Tambah `function closePanel()` dan pakai di tombol tutup. Daftarkan satu listener `document.addEventListener("keydown", ...)` di scope IIFE (bukan di `ensureUi`) untuk `Escape`: tutup panel lalu fokuskan `triggerBtn` dengan `preventScroll`.

- [ ] **Step 4: Jalankan test dan cek sintaks**

Run: `npm test && node --check src/content.js`
Expected: semua PASS, tidak ada error sintaks.

- [ ] **Step 5: Commit**

```bash
git add src/content.js tests/static.test.js
git commit -m "feat: panel Ask AI bergaya paper-ink"
```

---

### Task 2: Prompt default ringkas

**Files:**
- Modify: `src/core/config.js`
- Test: `tests/config.test.js`

**Interfaces:**
- Consumes: tidak ada.
- Produces: `DEFAULT_CONFIG.systemPrompt` dengan teks baru; `normalizeConfig({})` memakai teks itu; `mergeConfig` tidak berubah.

- [ ] **Step 1: Tulis test yang gagal**

Tambahkan ke `tests/config.test.js`:

```js
test("prompt default menjawab sesingkat mungkin", () => {
  assert.match(DEFAULT_CONFIG.systemPrompt, /sesingkat mungkin/i);
  assert.match(DEFAULT_CONFIG.systemPrompt, /pilihan A atau B/i);
  assert.match(DEFAULT_CONFIG.systemPrompt, /cukup jawab A atau B/i);
  assert.equal(normalizeConfig({}).systemPrompt, DEFAULT_CONFIG.systemPrompt);
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test prompt default FAIL.

- [ ] **Step 3: Implementasi**

Ganti `DEFAULT_CONFIG.systemPrompt` di `src/core/config.js` menjadi:

```js
"Jawab sesingkat mungkin dan langsung ke inti. Jika pertanyaannya pilihan A atau B, cukup jawab A atau B. Jangan menambahkan penjelasan kecuali diminta."
```

Jangan mengubah prompt tersimpan milik pengguna lama. Tombol "Reset prompt" di Pengaturan akan memakai default baru ini.

- [ ] **Step 4: Jalankan test**

Run: `npm test && node --check src/core/config.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add src/core/config.js tests/config.test.js
git commit -m "feat: prompt default jawab sesingkat mungkin"
```

---

### Task 3: Manifest dan popup

**Files:**
- Modify: `manifest.json`, `popup.html`, `src/popup.js`
- Test: `tests/static.test.js`

**Interfaces:**
- Consumes: tidak ada.
- Produces: manifest `name`/`default_title` = `Ask AI`, versi `1.2.0`; ID elemen popup tidak berubah.

- [ ] **Step 1: Tulis test yang gagal**

Di bagian atas `tests/static.test.js`, tambahkan:

```js
const popupHtml = readFileSync(new URL("../popup.html", import.meta.url), "utf8");
const popupJs = readFileSync(new URL("../src/popup.js", import.meta.url), "utf8");
```

Ubah test lama `versi manifest 1.1.0` menjadi:

```js
test("versi manifest 1.2.0", () => {
  assert.equal(manifest.version, "1.2.0");
});
```

Tambahkan:

```js
test("manifest memakai nama dan versi Ask AI", () => {
  assert.equal(manifest.name, "Ask AI");
  assert.equal(manifest.version, "1.2.0");
  assert.equal(manifest.action.default_title, "Ask AI");
  assert.match(manifest.description, /minta penjelasan/);
});

test("kunci storage tidak berubah", () => {
  assert.match(content, /studyAssistantConfig/);
  assert.match(content, /floatingButtonPosition/);
  assert.match(optionsJs, /studyAssistantConfig/);
});

test("popup memakai nama dan palet baru", () => {
  assert.match(popupHtml, /Ask AI/);
  assert.doesNotMatch(popupHtml, /Asisten Belajar AI/);
  assert.ok(popupHtml.includes("#F7F5F0"));
  assert.ok(!popupHtml.includes("#0F172A"));
  assert.ok(!popupHtml.includes("#2563EB"));
});

test("popup.js tidak memakai em dash", () => {
  assert.ok(!popupJs.includes("—"));
  assert.match(popupJs, /Siap\. Model:/);
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test versi/nama/palet popup FAIL.

- [ ] **Step 3: Implementasi**

`manifest.json`: `name` dan `action.default_title` menjadi `Ask AI`; `version` `1.2.0`; `description` menjadi `Baca halaman atau teks yang diblok, lalu minta penjelasan dari AI.`

`popup.html`: latar `#F7F5F0`, teks `#1C1B18`, lebar 320px; judul `Ask AI` 18px/650; sub 12.5px `#6B665C`; status berupa teks biasa (bukan kotak); tombol utama hitam `#1C1B18` radius 8px; tombol kedua bergaris `#8A8377`; checkbox `accent-color:#A33A1F`; kotak jawaban `#FFFDF9` border `#E2DED3`; focus-visible rust; `prefers-reduced-motion`.

Teks: `Baca & jelaskan`, `Pengaturan`, `Tampilkan tombol Ask AI di halaman`, `Salin jawaban`. Pertahankan semua ID yang dipakai `src/popup.js`.

`src/popup.js`: ganti `Siap — Model:` menjadi `Siap. Model:`; ganti `Salin Jawaban` menjadi `Salin jawaban` (termasuk teks reset).

- [ ] **Step 4: Jalankan test dan cek sintaks**

Run: `npm test && node --check src/popup.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add manifest.json popup.html src/popup.js tests/static.test.js
git commit -m "feat: popup dan manifest Ask AI"
```

---

### Task 4: Halaman Pengaturan

**Files:**
- Modify: `options.html`, `src/options.js`
- Test: `tests/static.test.js`

**Interfaces:**
- Consumes: tidak ada.
- Produces: semua ID form dan kelas `feedback ok/err` tetap sama.

- [ ] **Step 1: Tulis test yang gagal**

Di bagian atas `tests/static.test.js`, tambahkan:

```js
const optionsHtml = readFileSync(new URL("../options.html", import.meta.url), "utf8");
```

Tambahkan:

```js
test("options memakai nama dan struktur baru", () => {
  assert.match(optionsHtml, /Ask AI/);
  assert.doesNotMatch(optionsHtml, /Asisten Belajar AI/);
  assert.match(optionsHtml, /Koneksi API/);
  assert.match(optionsHtml, /Perilaku/);
  assert.ok(optionsHtml.includes("#F7F5F0"));
  assert.ok(!optionsHtml.includes("#0F172A"));
  assert.ok(!optionsHtml.includes("#2563EB"));
});

test("teks options tidak memakai em dash", () => {
  assert.ok(!optionsJs.includes("—"));
});
```

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test struktur baru FAIL; test em dash options tetap PASS karena belum ada em dash.

- [ ] **Step 3: Implementasi**

`options.html`: latar kertas, container 560px; judul `Ask AI` 21px/650; sub ringkas; dua `<section>` dengan `h2` `Koneksi API` dan `Perilaku`, dipisah border atas `#E2DED3`, bukan kartu. Input putih border `#8A8377`, radius 8px, focus ring rust. Label 12.5px/600. Tombol `Simpan` hitam, `Tes koneksi` bergaris, `Reset prompt` teks. Feedback memakai border kiri 2px (hijau/rust) tanpa kotak penuh warna. Toggle `Tampilkan tombol Ask AI di pojok kanan bawah halaman`. Pertahankan semua ID.

`src/options.js`: ubah `Prompt dikembalikan ke default (klik Simpan Pengaturan untuk menyimpan).` menjadi `Prompt dikembalikan ke default. Klik Simpan untuk menyimpan.` Pastikan tidak ada em dash.

- [ ] **Step 4: Jalankan test dan cek sintaks**

Run: `npm test && node --check src/options.js`
Expected: semua PASS.

- [ ] **Step 5: Commit**

```bash
git add options.html src/options.js tests/static.test.js
git commit -m "feat: halaman Pengaturan Ask AI"
```

---

### Task 5: Ikon, kontras, verifikasi visual, paket

**Files:**
- Modify: `icons/icon-16.png`, `icons/icon-48.png`, `icons/icon-128.png`
- Create: `tests/theme.test.js`, `tests/icons.test.js`
- Package: `~/Downloads/asisten-belajar-ai.zip`

**Interfaces:**
- Consumes: semua task sebelumnya.
- Produces: ikon ukuran 16/48/128, test kontras dan ikon, zip final.

- [ ] **Step 1: Tulis test yang gagal**

`tests/theme.test.js`:

```js
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const files = ["../src/content.js", "../popup.html", "../options.html"]
  .map((p) => readFileSync(new URL(p, import.meta.url), "utf8"))
  .join("\n");

const palette = {
  paper: "#F7F5F0", surface: "#FFFDF9", ink: "#1C1B18",
  muted: "#6B665C", accent: "#A33A1F", border: "#8A8377",
  error: "#B42318", success: "#2F6B4F",
};

function luminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("semua permukaan memakai palet paper-ink", () => {
  for (const color of Object.values(palette)) {
    assert.ok(files.toLowerCase().includes(color.toLowerCase()), color);
  }
  for (const old of ["#0f172a", "#2563eb", "#1e293b", "#334155", "#dc2626"]) {
    assert.ok(!files.toLowerCase().includes(old), old);
  }
  assert.ok(!files.toLowerCase().includes("linear-gradient"));
});

test("kontras teks dan border memenuhi ambang", () => {
  assert.ok(contrast(palette.ink, palette.paper) >= 15);
  assert.ok(contrast(palette.muted, palette.paper) >= 4.5);
  assert.ok(contrast(palette.accent, palette.paper) >= 4.5);
  assert.ok(contrast("#FFFFFF", palette.ink) >= 4.5);
  assert.ok(contrast("#FFFFFF", palette.accent) >= 4.5);
  assert.ok(contrast(palette.error, palette.paper) >= 4.5);
  assert.ok(contrast(palette.success, palette.paper) >= 4.5);
  assert.ok(contrast(palette.border, palette.paper) >= 3);
});
```

`tests/icons.test.js`: baca ketiga PNG, cek signature `\x89PNG`, lalu baca lebar/tinggi dari byte 16-23 dan samakan dengan 16/48/128.

- [ ] **Step 2: Jalankan test untuk memastikan gagal**

Run: `npm test`
Expected: test palet/ikon FAIL.

- [ ] **Step 3: Buat ikon**

Buat skrip sekali pakai di `/tmp` dengan Python PIL: kanvas 512x512 transparan, kotak membulat `#1C1B18` (margin 32, radius 112), tanda tanya putih memakai `/usr/share/fonts/TTF/DejaVuSans-Bold.ttf` ukuran ±330px di tengah. Simpan master 512, lalu downscale ke 128/48/16 dengan LANCZOS ke `icons/`. Periksa hasil 16px masih terbaca.

- [ ] **Step 4: Jalankan seluruh test, sintaks, dan verifikasi visual**

Run: `npm test && node --check src/content.js && node --check src/options.js && node --check src/popup.js && node --check src/background.js`
Expected: semua PASS.

Buat tangkapan layar headless untuk panel (viewport 320 dan 1280), popup, dan options. Periksa: tidak ada teks terpotong, tombol tutup panel terjangkau, tidak ada warna lama, tombol melayang polos.

- [ ] **Step 5: Buat zip dan kirim ke HP**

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

Verifikasi: `unzip -l` tidak memuat `tests/`, `docs/`, `.git`, `package.json`; manifest di zip versi `1.2.0`.

- [ ] **Step 6: Commit**

```bash
git add icons tests/theme.test.js tests/icons.test.js tests/static.test.js
git commit -m "feat: ikon Ask AI dan verifikasi palet"
```
