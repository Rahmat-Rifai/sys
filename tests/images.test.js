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
