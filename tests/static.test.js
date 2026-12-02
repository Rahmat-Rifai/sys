import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const background = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const content = readFileSync(new URL("../src/content.js", import.meta.url), "utf8");
const optionsJs = readFileSync(new URL("../src/options.js", import.meta.url), "utf8");
const popupHtml = readFileSync(new URL("../popup.html", import.meta.url), "utf8");
const popupJs = readFileSync(new URL("../src/popup.js", import.meta.url), "utf8");
const optionsHtml = readFileSync(new URL("../options.html", import.meta.url), "utf8");
const answerHtml = readFileSync(new URL("../answer.html", import.meta.url), "utf8");
const answerJs = readFileSync(new URL("../src/answer.js", import.meta.url), "utf8");

test("manifest tidak memuat helper tombol melayang", () => {
  const js = manifest.content_scripts[0].js;
  assert.ok(!js.includes("src/core/floating-button.js"));
  assert.ok(js.indexOf("src/core/image-picker.js") < js.indexOf("src/content.js"));
});

test("image-picker dimuat sebelum content.js", () => {
  const js = manifest.content_scripts[0].js;
  assert.ok(js.indexOf("src/core/image-picker.js") >= 0);
  assert.ok(js.indexOf("src/core/image-picker.js") < js.indexOf("src/content.js"));
});

test("versi manifest 1.4.0", () => {
  assert.equal(manifest.version, "1.4.0");
});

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

test("options.js memakai mergeConfig saat simpan", () => {
  assert.match(optionsJs, /mergeConfig/);
});

test("options.js membaca ulang config tersimpan saat Simpan ditekan", () => {
  assert.match(
    optionsJs,
    /saveBtn\.addEventListener\("click", async \(\) => \{[\s\S]*?chrome\.storage\.local\.get\("studyAssistantConfig"\)/
  );
});

test("options.js menangani gagal baca/tulis config saat Simpan", () => {
  assert.match(optionsJs, /Gagal menyimpan pengaturan/);
});

test("manifest memakai nama dan versi Ask AI - Baca Halaman", () => {
  assert.equal(manifest.name, "Ask AI - Baca Halaman");
  assert.equal(manifest.version, "1.4.0");
  assert.equal(manifest.action.default_title, "Ask AI - Baca Halaman");
  assert.match(manifest.description, /minta penjelasan/);
});

test("kunci storage config tidak berubah", () => {
  assert.match(optionsJs, /studyAssistantConfig/);
  assert.doesNotMatch(content, /floatingButtonPosition/);
});

test("opsi tidak punya toggle tombol melayang", () => {
  assert.doesNotMatch(optionsHtml, /showFloatingButton/);
  assert.doesNotMatch(optionsJs, /showFloatingButton/);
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

test("background menyiapkan gambar sebelum memanggil model", () => {
  assert.match(background, /prepareImages/);
  assert.match(background, /prepared\.images/);
  assert.match(background, /imageCount/);
  assert.match(background, /buildAskError/);
});

test("background memakai model vision khusus saat mengirim gambar", () => {
  assert.match(background, /imageRequestPlan/);
  assert.match(background, /imagePlan\.model/);
  assert.match(background, /imageWarning/);
});

test("options menyimpan model gambar vision", () => {
  assert.match(optionsHtml, /id="visionModel"/);
  assert.match(optionsHtml, /Model gambar/);
  assert.match(optionsJs, /visionModelEl/);
  assert.match(optionsJs, /visionModel/);
});

test("gambar dari header/footer/nav/aside dilewati", () => {
  assert.match(content, /header, footer, nav, aside/);
  assert.match(content, /article, main, \[role='main'\]/);
});

test("popup tidak punya tombol Pengaturan", () => {
  assert.doesNotMatch(popupHtml, /optionsBtn/);
  assert.doesNotMatch(popupHtml, /Pengaturan/);
  assert.doesNotMatch(popupJs, /optionsBtn/);
  assert.doesNotMatch(popupJs, /openOptionsPage/);
});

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

test("background tidak membuka opsi lewat pesan OPEN_OPTIONS", () => {
  assert.doesNotMatch(background, /OPEN_OPTIONS/);
  assert.doesNotMatch(background, /openOptionsPage/);
});

