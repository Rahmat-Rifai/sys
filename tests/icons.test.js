import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function decodePng(buffer) {
  assert.deepEqual(buffer.subarray(0, 8), PNG_SIGNATURE);
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    offset += 4;
    const type = buffer.toString("ascii", offset, offset + 4);
    offset += 4;
    const data = buffer.subarray(offset, offset + length);
    offset += length + 4;
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
  }

  assert.equal(bitDepth, 8);
  assert.equal(colorType, 6);
  assert.equal(interlace, 0);

  const raw = inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = width * bpp;
  const pixels = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const row = raw.subarray(rowStart + 1, rowStart + 1 + stride);
    const out = pixels.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null;

    for (let i = 0; i < stride; i++) {
      const left = i >= bpp ? out[i - bpp] : 0;
      const up = prev ? prev[i] : 0;
      const upLeft = prev && i >= bpp ? prev[i - bpp] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = Math.floor((left + up) / 2);
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      } else if (filter !== 0) {
        throw new Error(`filter PNG tidak dikenal: ${filter}`);
      }
      out[i] = (row[i] + predictor) & 0xff;
    }
  }

  return { width, height, pixels };
}

function countPixels(png, predicate) {
  let count = 0;
  for (let i = 0; i < png.pixels.length; i += 4) {
    if (predicate(png.pixels[i], png.pixels[i + 1], png.pixels[i + 2], png.pixels[i + 3])) {
      count += 1;
    }
  }
  return count;
}

for (const size of [16, 48, 128]) {
  test(`ikon ${size}px memakai tinta gelap, bukan biru`, () => {
    const png = decodePng(readFileSync(new URL(`../icons/icon-${size}.png`, import.meta.url)));
    assert.equal(png.width, size);
    assert.equal(png.height, size);

    const total = size * size;
    const ink = countPixels(
      png,
      (r, g, b, a) => a > 200 && Math.abs(r - 0x1c) <= 12 && Math.abs(g - 0x1b) <= 12 && Math.abs(b - 0x18) <= 12
    );
    const white = countPixels(png, (r, g, b, a) => a > 200 && r > 230 && g > 230 && b > 230);
    // Abaikan piksel tepi yang hampir transparan (alpha rendah) dari downscale LANCZOS.
    const blue = countPixels(png, (r, g, b, a) => a > 32 && b > r + 40);

    assert.ok(ink > total * 0.3, `piksel tinta terlalu sedikit: ${ink}/${total}`);
    assert.ok(white >= 3, `tanda tanya putih tidak terlihat: ${white} piksel`);
    assert.equal(blue, 0, `masih ada piksel biru: ${blue}`);
  });
}
