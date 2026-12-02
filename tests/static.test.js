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
