import test from "node:test";
import assert from "node:assert/strict";
import "../src/core/context.js";

const C = globalThis.ABAI_CONTEXT;

test("normalizeState memberi default aman", () => {
  const state = C.normalizeState(null);
  assert.equal(state.version, 1);
  assert.equal(state.enabled, false);
  assert.deepEqual(state.entries, []);
});

test("normalizeState membuang entri rusak dan membatasi jumlah", () => {
  const entries = Array.from({ length: 8 }, (_, i) => ({
    question: `Soal ${i}`,
    answer: `Jawaban ${i}`,
    createdAt: i,
  }));
  const state = C.normalizeState({ enabled: true, entries: [null, { question: "" }, ...entries] });
  assert.equal(state.enabled, true);
  assert.equal(state.entries.length, C.MAX_ENTRIES);
  assert.equal(state.entries.at(-1).question, "Soal 7");
});

test("toggleState mempertahankan riwayat", () => {
  let state = C.normalizeState({ enabled: true, entries: [{ question: "Q", answer: "A" }] });
  state = C.toggleState(state, false);
  assert.equal(state.enabled, false);
  assert.equal(state.entries.length, 1);
});

test("clearEntries mengosongkan riwayat tanpa mengubah status", () => {
  const state = C.clearEntries(
    C.normalizeState({ enabled: true, entries: [{ question: "Q", answer: "A" }] })
  );
  assert.equal(state.enabled, true);
  assert.deepEqual(state.entries, []);
});

test("appendEntry tidak menambah saat fitur mati", () => {
  const state = C.appendEntry(C.normalizeState({ enabled: false }), "Q", "A");
  assert.deepEqual(state.entries, []);
});

test("appendEntry menambah soal dan jawaban", () => {
  let state = C.normalizeState({ enabled: true });
  state = C.appendEntry(state, "Soal 1", "Jawaban 1", 100);
  assert.equal(state.entries.length, 1);
  assert.deepEqual(state.entries[0], {
    question: "Soal 1",
    answer: "Jawaban 1",
    createdAt: 100,
  });
});

test("appendEntry mengganti jawaban soal terakhir tanpa duplikat", () => {
  let state = C.normalizeState({ enabled: true });
  state = C.appendEntry(state, "Soal 1", "Jawaban lama", 100);
  state = C.appendEntry(state, "Soal 1", "Jawaban baru", 200);
  assert.equal(state.entries.length, 1);
  assert.equal(state.entries[0].answer, "Jawaban baru");
  assert.equal(state.entries[0].createdAt, 200);
});

test("appendEntry membatasi total karakter dan membuang yang paling lama", () => {
  let state = C.normalizeState({ enabled: true });
  state = C.appendEntry(state, "x".repeat(3000), "y".repeat(1500), 1);
  state = C.appendEntry(state, "a".repeat(3000), "b".repeat(1500), 2);
  assert.equal(state.entries.length, 1);
  assert.ok(C.formatContextForPrompt(state).length <= C.MAX_TOTAL_CHARS);
});

test("formatContextForPrompt kosong saat mati atau riwayat kosong", () => {
  assert.equal(C.formatContextForPrompt(C.normalizeState({ enabled: false })), "");
  assert.equal(C.formatContextForPrompt(C.normalizeState({ enabled: true })), "");
});

test("formatContextForPrompt memuat soal dan jawaban", () => {
  const state = C.normalizeState({
    enabled: true,
    entries: [{ question: "Soal 1", answer: "Jawaban 1" }],
  });
  const text = C.formatContextForPrompt(state);
  assert.match(text, /Konteks soal sebelumnya/);
  assert.match(text, /Soal 1: Soal 1/);
  assert.match(text, /Jawaban 1: Jawaban 1/);
});

test("contextMeta memberi status yang bisa ditampilkan", () => {
  assert.equal(C.contextMeta(C.normalizeState({ enabled: false })), "");
  assert.equal(C.contextMeta(C.normalizeState({ enabled: true })), "Konteks aktif");
  assert.equal(
    C.contextMeta(C.normalizeState({ enabled: true, entries: [{ question: "Q", answer: "A" }] })),
    "Konteks: 1 soal"
  );
});

test("formatContextForPrompt tetap dalam batas walau banyak baris baru", () => {
  const longQuestion = Array.from({ length: 200 }, (_, i) => `baris ${i} isi soal`).join("\n");
  let state = C.normalizeState({ enabled: true });
  for (let i = 0; i < 6; i += 1) {
    state = C.appendEntry(state, `${longQuestion} ${i}`, "jawaban\n".repeat(100), i + 1);
  }
  const text = C.formatContextForPrompt(state);
  assert.ok(text.length > 0);
  assert.ok(text.length <= C.MAX_TOTAL_CHARS);
});

test("imageQuestionLabel stabil untuk gambar sama dan beda untuk gambar berbeda", () => {
  const images = [{ dataUrl: "data:image/jpeg;base64,AAAA", label: "Tangkapan layar halaman" }];
  const a = C.imageQuestionLabel("Halaman ujian", images);
  const b = C.imageQuestionLabel("Halaman ujian", images);
  const c = C.imageQuestionLabel("Halaman ujian", [
    { ...images[0], dataUrl: "data:image/jpeg;base64,BBBB" },
  ]);
  assert.match(a, /^\[soal bergambar\] #[0-9a-f]{8}$/);
  assert.equal(a, b);
  assert.notEqual(a, c);
});
