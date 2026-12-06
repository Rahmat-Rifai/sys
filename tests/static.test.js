import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const background = readFileSync(new URL("../src/background.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
const content = readFileSync(new URL("../src/content.js", import.meta.url), "utf8");
const contextCore = readFileSync(new URL("../src/core/context.js", import.meta.url), "utf8");
const optionsJs = readFileSync(new URL("../src/options.js", import.meta.url), "utf8");
const popupHtml = readFileSync(new URL("../popup.html", import.meta.url), "utf8");
const popupJs = readFileSync(new URL("../src/popup.js", import.meta.url), "utf8");
const optionsHtml = readFileSync(new URL("../options.html", import.meta.url), "utf8");

test("floating-button dimuat sebelum content.js", () => {
  const js = manifest.content_scripts[0].js;
  assert.ok(js.indexOf("src/core/floating-button.js") >= 0);
  assert.ok(js.indexOf("src/core/floating-button.js") < js.indexOf("src/content.js"));
});

test("image-picker dimuat sebelum content.js", () => {
  const js = manifest.content_scripts[0].js;
  assert.ok(js.indexOf("src/core/image-picker.js") >= 0);
  assert.ok(js.indexOf("src/core/image-picker.js") < js.indexOf("src/content.js"));
});

test("versi manifest 1.4.2", () => {
  assert.equal(manifest.version, "1.4.2");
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

test("panel memakai border-box agar maxWidth tidak menambah border", () => {
  assert.match(content, /box-sizing:border-box/);
});

test("drag direset saat pointer capture hilang atau window blur", () => {
  assert.match(content, /lostpointercapture/);
  assert.match(content, /addEventListener\("blur"/);
});

test("options.js membaca ulang config tersimpan saat Simpan ditekan", () => {
  assert.match(
    optionsJs,
    /saveBtn\.addEventListener\("click", async \(\) => \{[\s\S]*?chrome\.storage\.local\.get\("studyAssistantConfig"\)/
  );
});

test("header panel melipat agar tombol tutup tetap terjangkau di panel sempit", () => {
  assert.match(content, /\.header\s*\{[^}]*flex-wrap:wrap/);
  assert.match(content, /\.header-actions\s*\{[^}]*flex-wrap:wrap/);
  assert.match(content, /\.title\s*\{[^}]*text-overflow:ellipsis/);
});

test("drag yang dibatalkan menyimpan posisi dan listener blur tidak menumpuk", () => {
  assert.match(content, /function cancelDrag\(\)[\s\S]*?persistPosition\(\)/);
  assert.match(content, /window\.addEventListener\("blur", cancelDrag\)/);
  assert.equal(content.match(/addEventListener\("blur"/g).length, 1);
});

test("options.js menangani gagal baca/tulis config saat Simpan", () => {
  assert.match(optionsJs, /Gagal menyimpan pengaturan/);
});

test("tombol melayang polos tanpa teks atau ikon", () => {
  assert.match(content, /triggerBtn\.setAttribute\("aria-label", "Ask AI"\)/);
  assert.doesNotMatch(content, /triggerBtn\.title/);
  assert.doesNotMatch(content, /createTriggerIcon/);
  assert.doesNotMatch(content, /triggerBtn\.textContent\s*=/);
  assert.doesNotMatch(content, /M12 2\.5/);
});

test("mode gambar mengambil tangkapan layar halaman", () => {
  assert.match(content, /CAPTURE_SCREENSHOT/);
  assert.match(content, /capturePageScreenshot/);
  assert.match(content, /Tangkapan layar halaman/);
  assert.match(content, /visibility = "hidden"/);
  assert.match(background, /captureVisibleTab/);
  assert.match(background, /format: "jpeg"/);
  assert.match(background, /CAPTURE_SCREENSHOT/);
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

test("manifest memakai nama dan versi Ask AI - Baca Halaman", () => {
  assert.equal(manifest.name, "Ask AI - Baca Halaman");
  assert.equal(manifest.version, "1.4.2");
  assert.equal(manifest.action.default_title, "Ask AI - Baca Halaman");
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

test("panel menampilkan peringatan bila model gambar tidak valid", () => {
  assert.match(content, /imageWarning/);
  assert.match(content, /notice/);
});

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

test("panel memakai helper pemilihan gambar", () => {
  assert.match(content, /ABAI_IMAGE_PICKER\.imagesForRequest/);
  assert.match(content, /collectPageImageDescriptors/);
  assert.match(content, /buildImageMeta/);
  assert.match(content, /imageFailed/);
});

test("gambar dari header/footer/nav/aside dilewati", () => {
  assert.match(content, /header, footer, nav, aside/);
  assert.match(content, /article, main, \[role='main'\]/);
});

test("panel tidak punya tombol Setelan di samping tombol tutup", () => {
  assert.doesNotMatch(content, /settingsBtn/);
  assert.doesNotMatch(content, /textContent = "Setelan"/);
  assert.doesNotMatch(content, /OPEN_OPTIONS/);
  assert.match(content, /actions\.append\(copyBtn, closeBtn\)/);
});

test("popup tidak punya tombol Pengaturan", () => {
  assert.doesNotMatch(popupHtml, /optionsBtn/);
  assert.doesNotMatch(popupHtml, /Pengaturan/);
  assert.doesNotMatch(popupJs, /optionsBtn/);
  assert.doesNotMatch(popupJs, /openOptionsPage/);
});

test("background tidak membuka opsi lewat pesan OPEN_OPTIONS", () => {
  assert.doesNotMatch(background, /OPEN_OPTIONS/);
  assert.doesNotMatch(background, /openOptionsPage/);
});

test("klik tombol saat permintaan berjalan tetap membuka panel", () => {
  const openIndex = content.indexOf('panelEl.classList.add("open")');
  const guardIndex = content.indexOf("if (inFlight) return;");
  assert.ok(openIndex > -1);
  assert.ok(guardIndex > -1);
  assert.ok(openIndex < guardIndex);
});

test("context dimuat sebelum content.js", () => {
  const js = manifest.content_scripts[0].js;
  assert.ok(js.indexOf("src/core/context.js") >= 0);
  assert.ok(js.indexOf("src/core/context.js") < js.indexOf("src/content.js"));
});

test("panel punya toggle konteks dan tombol hapus", () => {
  assert.match(content, /Konteks: aktif/);
  assert.match(content, /Konteks: mati/);
  assert.match(content, /Hapus konteks/);
  assert.match(content, /ABAI_CONTEXT/);
  assert.match(content, /ABAI_CONTEXT\.STORAGE_KEY/);
  assert.match(contextCore, /studyAssistantContext/);
  assert.match(contextCore, /soal bergambar/);
});

test("metadata konteks dirender ulang saat state berubah", () => {
  assert.match(content, /function renderMeta/);
  assert.match(content, /function setMeta/);
  assert.match(content, /applyContextState[\s\S]*?renderMeta\(\)/);
  assert.match(content, /CONTEXT_SET_ENABLED/);
  assert.match(content, /CONTEXT_CLEAR/);
});

test("background memuat dan menyimpan konteks setelah jawaban", () => {
  assert.match(background, /core\/context-store\.js/);
  assert.match(background, /formatContextForPrompt/);
  assert.match(background, /contextStore\.append/);
  assert.match(background, /contextCount/);
  assert.match(background, /imageQuestionLabel/);
  assert.match(background, /contextWarning/);
});
