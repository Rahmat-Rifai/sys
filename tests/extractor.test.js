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

test("dengan gambar teks meminta model membaca soal dari gambar", () => {
  const messages = buildStudyMessages(config, "Teks halaman", "Halaman", false, [
    { dataUrl: "data:image/jpeg;base64,BBBB", label: "Tangkapan layar halaman" },
  ]);
  assert.match(messages[1].content[0].text, /baca.*soal.*gambar/i);
});

test("konteks soal sebelumnya masuk sebelum teks halaman", () => {
  const messages = buildStudyMessages(
    config,
    "Soal baru",
    "Halaman",
    false,
    [],
    "Konteks soal sebelumnya:\nSoal 1: Soal lama\nJawaban 1: Jawaban lama"
  );
  assert.equal(typeof messages[1].content, "string");
  assert.match(messages[1].content, /Konteks soal sebelumnya/);
  assert.ok(
    messages[1].content.indexOf("Konteks soal sebelumnya") <
      messages[1].content.indexOf("Soal baru")
  );
});
