import test from "node:test";
import assert from "node:assert/strict";
import { buildAskError } from "../src/core/ask-error.js";

test("400 dengan gambar menambahkan petunjuk vision", () => {
  const message = buildAskError("API error (400): format tidak didukung", 1);
  assert.match(message, /tidak mendukung gambar/);
});

test("422 dengan gambar menambahkan petunjuk vision", () => {
  const message = buildAskError("API error (422): unprocessable", 2);
  assert.match(message, /Jika model tidak mendukung gambar/i);
});

test("400 tanpa gambar tidak menambahkan petunjuk vision", () => {
  const message = buildAskError("API error (400): temperature tidak didukung", 0);
  assert.equal(message, "API error (400): temperature tidak didukung");
});

test("500 dengan gambar tidak menambahkan petunjuk vision", () => {
  const message = buildAskError("API error (500): server gagal", 2);
  assert.equal(message, "API error (500): server gagal");
});

test("pesan kosong memakai fallback", () => {
  assert.equal(
    buildAskError("", 0),
    "Terjadi kesalahan saat memanggil API."
  );
});
