import test from "node:test";
import assert from "node:assert/strict";
import "../src/core/image-picker.js";

const P = globalThis.ABAI_IMAGE_PICKER;

const base = {
  naturalWidth: 800,
  naturalHeight: 600,
  hidden: false,
  rectWidth: 800,
  rectHeight: 600,
  inMain: true,
  inSection: false,
  label: "Diagram",
};

test("imagesForRequest tidak memanggil kolektor saat toggle mati", () => {
  let called = false;
  const result = P.imagesForRequest(false, () => {
    called = true;
    return [{ ...base, url: "https://contoh.test/a.png" }];
  });
  assert.deepEqual(result, []);
  assert.equal(called, false);
});

test("imagesForRequest memilih gambar saat toggle hidup", () => {
  const result = P.imagesForRequest(true, () => [
    { ...base, url: "https://contoh.test/a.png" },
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].url, "https://contoh.test/a.png");
});

test("selectPageImages membuang kecil, tersembunyi, sempit, dan bagian luar konten", () => {
  const result = P.selectPageImages([
    { ...base, url: "https://contoh.test/a.png" },
    { ...base, url: "https://contoh.test/kecil.png", naturalWidth: 50, naturalHeight: 50 },
    { ...base, url: "https://contoh.test/sempit.png", rectWidth: 40 },
    { ...base, url: "https://contoh.test/hidden.png", hidden: true },
    { ...base, url: "https://contoh.test/nav.png", inMain: false, inSection: true },
    { ...base, url: "file:///tmp/a.png" },
  ]);
  assert.deepEqual(result.map((item) => item.url), ["https://contoh.test/a.png"]);
});

test("selectPageImages membuang duplikat dan membatasi 20", () => {
  const items = Array.from({ length: 25 }, (_, i) => ({
    ...base,
    url: `https://contoh.test/${i}.png`,
  }));
  items.splice(1, 0, { ...base, url: "https://contoh.test/0.png" });
  const result = P.selectPageImages(items);
  assert.equal(result.length, 20);
  assert.equal(new Set(result.map((item) => item.url)).size, 20);
});

test("selectPageImages membatasi total data URL kandidat", () => {
  const big = "A".repeat(1_900_000);
  const items = [0, 1, 2].map((i) => ({
    ...base,
    url: `data:image/png;base64,${String.fromCharCode(65 + i)}${big}`,
  }));
  const result = P.selectPageImages(items);
  assert.equal(result.length, 2);
});

test("selectPageImages memotong label 120 karakter", () => {
  const result = P.selectPageImages([
    { ...base, url: "https://contoh.test/a.png", label: "x".repeat(200) },
  ]);
  assert.equal(result[0].label.length, 120);
});

test("selectPageImages mengutamakan gambar utama sebelum batas 20", () => {
  const items = Array.from({ length: 20 }, (_, i) => ({
    ...base,
    url: `https://contoh.test/biasa-${i}.png`,
    inMain: false,
  }));
  items.push({ ...base, url: "https://contoh.test/utama.png", inMain: true });
  const result = P.selectPageImages(items);
  assert.equal(result.length, 20);
  assert.equal(result[0].url, "https://contoh.test/utama.png");
  assert.ok(result.some((item) => item.url === "https://contoh.test/utama.png"));
});

test("selectPageImages mengutamakan gambar utama lalu urutan dokumen", () => {
  const result = P.selectPageImages([
    { ...base, url: "https://contoh.test/biasa.png", inMain: false },
    { ...base, url: "https://contoh.test/utama.png", inMain: true },
  ]);
  assert.deepEqual(result.map((item) => item.url), [
    "https://contoh.test/utama.png",
    "https://contoh.test/biasa.png",
  ]);
});

test("buildImageMeta menyebut jumlah gambar yang gagal", () => {
  assert.equal(
    P.buildImageMeta("Sumber: Halaman web", 4, 2, 2),
    "Sumber: Halaman web + 2 gambar (2 gagal)"
  );
});

test("buildImageMeta membedakan tidak ada kandidat dan semua gagal", () => {
  assert.equal(
    P.buildImageMeta("Sumber: Halaman web", 0, 0, 0),
    "Sumber: Halaman web (tidak ada gambar)"
  );
  assert.equal(
    P.buildImageMeta("Sumber: Halaman web", 3, 0, 3),
    "Sumber: Halaman web (gambar tidak tersedia)"
  );
});

test("buildImageMeta tanpa kegagalan", () => {
  assert.equal(
    P.buildImageMeta("Sumber: Teks terpilih", 1, 1, 0),
    "Sumber: Teks terpilih + 1 gambar"
  );
});
