import test from "node:test";
import assert from "node:assert/strict";
import { createContextStore } from "../src/core/context-store.js";

function fakeStorage(initial = {}) {
  let data = { ...initial };
  let setCalls = 0;
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    get data() {
      return data;
    },
    get setCalls() {
      return setCalls;
    },
    async get(key) {
      await tick();
      return { [key]: data[key] };
    },
    async set(object) {
      await tick();
      setCalls += 1;
      data = { ...data, ...object };
    },
  };
}

test("append paralel tidak menghilangkan entri", async () => {
  const storage = fakeStorage();
  const store = createContextStore({ storage, now: () => 1 });
  await store.setEnabled(true);
  await Promise.all([
    store.append("Soal 1", "Jawaban 1"),
    store.append("Soal 2", "Jawaban 2"),
  ]);
  const state = await store.load();
  assert.equal(state.entries.length, 2);
  assert.deepEqual(
    state.entries.map((entry) => entry.question),
    ["Soal 1", "Soal 2"]
  );
});

test("setEnabled mempertahankan riwayat dan clear mengosongkan", async () => {
  const storage = fakeStorage();
  const store = createContextStore({ storage });
  await store.setEnabled(true);
  await store.append("Soal", "Jawaban");
  const off = await store.setEnabled(false);
  assert.equal(off.enabled, false);
  assert.equal(off.entries.length, 1);
  const cleared = await store.clear();
  assert.equal(cleared.enabled, false);
  assert.equal(cleared.entries.length, 0);
});

test("append saat nonaktif tidak menulis storage", async () => {
  const storage = fakeStorage();
  const store = createContextStore({ storage });
  const before = storage.setCalls;
  const state = await store.append("Soal", "Jawaban");
  assert.equal(state.enabled, false);
  assert.equal(state.entries.length, 0);
  assert.equal(storage.setCalls, before);
});

test("load menormalisasi data rusak", async () => {
  const storage = fakeStorage({
    studyAssistantContext: {
      enabled: true,
      entries: [null, { question: "tanpa jawaban" }, { question: "Soal", answer: "Jawaban" }],
    },
  });
  const store = createContextStore({ storage });
  const state = await store.load();
  assert.equal(state.enabled, true);
  assert.equal(state.entries.length, 1);
  assert.equal(state.entries[0].question, "Soal");
});

test("operasi gagal diteruskan agar pemanggil bisa menanganinya", async () => {
  const storage = {
    async get() {
      throw new Error("storage rusak");
    },
    async set() {
      throw new Error("storage rusak");
    },
  };
  const store = createContextStore({ storage });
  await assert.rejects(() => store.load(), /storage rusak/);
  await assert.rejects(() => store.setEnabled(true), /storage rusak/);
});
