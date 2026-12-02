import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_IMAGES,
  MAX_PNG_BYTES,
  MAX_SOURCE_BYTES,
  MAX_SOURCE_PIXELS,
  fitWithin,
  selectCandidates,
  compressionSteps,
  prepareImages,
} from "../src/core/images.js";
import { buildStudyMessages } from "../src/core/extractor.js";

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

function fakeBlob(type = "image/png", size = 1000) {
  return { type, size, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
}

function fakeResponse(blob, headers = {}) {
  return {
    ok: true,
    headers: {
      get(name) {
        const key = String(name).toLowerCase();
        if (Object.prototype.hasOwnProperty.call(headers, key)) {
          return headers[key];
        }
        return key === "content-type" ? blob.type : null;
      },
    },
    blob: async () => blob,
  };
}

function fakeCanvasClass(pngSize = 1000, jpegSize = 1000) {
  return class {
    constructor(width, height) {
      this.width = width;
      this.height = height;
    }
    getContext() {
      return {
        fillStyle: "",
        fillRect() {},
        drawImage() {},
        imageSmoothingEnabled: false,
        imageSmoothingQuality: "",
      };
    }
    async convertToBlob({ type }) {
      return fakeBlob(type, type === "image/png" ? pngSize : jpegSize);
    }
  };
}

const bitmap = { width: 1000, height: 1000, close() {} };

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
      OffscreenCanvasImpl: fakeCanvasClass(MAX_PNG_BYTES + 1, 1000),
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

test("prepareImages + buildStudyMessages menghasilkan dua image_url", async () => {
  let counter = 0;
  const prepared = await prepareImages(
    [
      { url: "https://contoh.test/a.png", label: "Diagram", width: 800, height: 400, inMain: true },
      { url: "https://contoh.test/b.png", label: "Foto", width: 800, height: 400, inMain: true },
    ],
    {
      fetchImpl: async () => fakeResponse(fakeBlob()),
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(),
      toDataUrlImpl: async (blob) => `data:${blob.type};base64,${++counter}`,
    }
  );
  const messages = buildStudyMessages(
    { systemPrompt: "Prompt uji" },
    "Teks halaman",
    "Halaman",
    false,
    prepared.images
  );
  const parts = messages[1].content;
  assert.equal(parts.filter((part) => part.type === "image_url").length, 2);
  assert.equal(parts[1].text, "Gambar 1: Diagram");
  assert.equal(parts[3].text, "Gambar 2: Foto");
});

test("prepareImages melewati kandidat di atas batas piksel tanpa fetch", async () => {
  let fetched = false;
  const result = await prepareImages(
    [
      {
        url: "https://contoh.test/besar.png",
        label: "Terlalu besar",
        width: 10000,
        height: 10000,
        inMain: true,
      },
    ],
    {
      fetchImpl: async () => {
        fetched = true;
        return fakeResponse(fakeBlob());
      },
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(),
      toDataUrlImpl: async () => "data:image/png;base64,AAAA",
    }
  );
  assert.equal(fetched, false);
  assert.equal(result.images.length, 0);
  assert.equal(result.failed, 1);
  assert.ok(MAX_SOURCE_PIXELS < 10000 * 10000);
});

test("prepareImages menolak content-length besar sebelum blob", async () => {
  let blobCalled = false;
  const response = {
    ok: true,
    headers: {
      get(name) {
        if (name.toLowerCase() === "content-type") return "image/png";
        if (name.toLowerCase() === "content-length") return String(MAX_SOURCE_BYTES + 1);
        return null;
      },
    },
    blob: async () => {
      blobCalled = true;
      return fakeBlob();
    },
  };
  const result = await prepareImages(
    [{ url: "https://contoh.test/a.png", label: "", width: 800, height: 400, inMain: true }],
    {
      fetchImpl: async () => response,
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(),
      toDataUrlImpl: async () => "data:image/png;base64,AAAA",
    }
  );
  assert.equal(blobCalled, false);
  assert.equal(result.failed, 1);
});

test("prepareImages menolak content-type non-gambar sebelum blob", async () => {
  let blobCalled = false;
  const response = {
    ok: true,
    headers: {
      get(name) {
        return name.toLowerCase() === "content-type" ? "text/html" : null;
      },
    },
    blob: async () => {
      blobCalled = true;
      return fakeBlob("text/html");
    },
  };
  const result = await prepareImages(
    [{ url: "https://contoh.test/a.html", label: "", width: 800, height: 400, inMain: true }],
    {
      fetchImpl: async () => response,
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(),
      toDataUrlImpl: async () => "data:image/png;base64,AAAA",
    }
  );
  assert.equal(blobCalled, false);
  assert.equal(result.failed, 1);
});

test("selectCandidates menolak host privat dan IPv6 lokal yang disamarkan", () => {
  const base = { width: 800, height: 600, label: "", inMain: true };
  const urls = [
    "http://[::ffff:127.0.0.1]/a.png",
    "http://[::ffff:c0a8:101]/a.png",
    "http://[fd00::1]/a.png",
    "http://[fe80::1]/a.png",
    "http://[::1]/a.png",
    "http://foo.localhost/a.png",
    "http://localhost./a.png",
    "http://127.0.0.1.nip.io/a.png",
    "http://127-0-0-1.nip.io/a.png",
    "http://192.168.1.1.nip.io/a.png",
    "http://192-168-1-1.nip.io/a.png",
    "http://printer.internal/a.png",
    "http://router.home.arpa/a.png",
    "http://169.254.169.254/a.png",
    "http://100.64.0.1/a.png",
    "http://0.0.0.0/a.png",
    "http://intranet/a.png",
  ];
  assert.deepEqual(
    selectCandidates(urls.map((url) => ({ ...base, url }))),
    []
  );
});

test("selectCandidates tetap menerima host publik", () => {
  const base = { width: 800, height: 600, label: "", inMain: true };
  const result = selectCandidates([
    { ...base, url: "https://contoh.test/a.png" },
    { ...base, url: "http://[2001:4860:4860::8888]/a.png" },
    { ...base, url: "https://1.2.3.4.example.com/a.png" },
    { ...base, url: "https://1-2-3-4.example.com/a.png" },
  ]);
  assert.equal(result.length, 4);
});

test("prepareImages meminta fetch menolak redirect", async () => {
  let seenOptions = null;
  await prepareImages(
    [{ url: "https://contoh.test/a.png", label: "", width: 800, height: 400, inMain: true }],
    {
      fetchImpl: async (_url, options) => {
        seenOptions = options;
        return fakeResponse(fakeBlob());
      },
      createImageBitmapImpl: async () => bitmap,
      OffscreenCanvasImpl: fakeCanvasClass(),
      toDataUrlImpl: async () => "data:image/png;base64,AAAA",
    }
  );
  assert.equal(seenOptions.redirect, "error");
});
