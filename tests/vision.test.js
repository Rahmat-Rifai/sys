import test from "node:test";
import assert from "node:assert/strict";
import {
  buildVisionWarning,
  imageRequestPlan,
  modelSupportsVision,
} from "../src/core/vision.js";

test("model deepseek dikenali sebagai teks-only", () => {
  assert.equal(modelSupportsVision("coa/deepseek-v4-1-flash-1017"), false);
  assert.equal(modelSupportsVision("deepseek-v4-1-flash-1017"), false);
  assert.equal(modelSupportsVision("coa"), false);
});

test("model vision dan model tak dikenal dianggap mendukung gambar", () => {
  assert.equal(modelSupportsVision("coa/gpt-6-luna"), true);
  assert.equal(modelSupportsVision("coa/gemini-3-8-flash"), true);
  assert.equal(modelSupportsVision("model-kustom"), true);
  assert.equal(modelSupportsVision(""), false);
});

test("gambar memakai model utama bila sudah vision", () => {
  assert.deepEqual(
    imageRequestPlan(
      { model: "coa/gpt-6-luna", visionModel: "coa/gemini-3-8-flash" },
      2
    ),
    { sendImages: true, model: "coa/gpt-6-luna", warning: "" }
  );
});

test("gambar otomatis pindah ke model vision saat model teks deepseek", () => {
  assert.deepEqual(
    imageRequestPlan(
      {
        model: "coa/deepseek-v4-1-flash-1017",
        visionModel: "coa/gpt-6-luna",
      },
      2
    ),
    { sendImages: true, model: "coa/gpt-6-luna", warning: "" }
  );
});

test("tanpa model vision yang valid gambar tidak dikirim dan ada peringatan", () => {
  const plan = imageRequestPlan(
    {
      model: "coa/deepseek-v4-1-flash-1017",
      visionModel: "coa/deepseek-v4-1-flash-1017",
    },
    2
  );
  assert.equal(plan.sendImages, false);
  assert.equal(plan.model, "coa/deepseek-v4-1-flash-1017");
  assert.match(plan.warning, /tidak mendukung gambar/i);
  assert.match(plan.warning, /tidak dikirim/i);
  assert.match(plan.warning, /model vision/i);
});

test("plan tanpa kandidat gambar tidak memberi peringatan", () => {
  assert.deepEqual(
    imageRequestPlan(
      { model: "coa/deepseek-v4-1-flash-1017", visionModel: "coa/gpt-6-luna" },
      0
    ),
    { sendImages: false, model: "coa/deepseek-v4-1-flash-1017", warning: "" }
  );
  assert.deepEqual(
    imageRequestPlan(
      { model: "coa/deepseek-v4-1-flash-1017", visionModel: "coa/gpt-6-luna" },
      "x"
    ),
    { sendImages: false, model: "coa/deepseek-v4-1-flash-1017", warning: "" }
  );
});

test("buildVisionWarning menyebut model dan tetap masuk akal tanpa nama", () => {
  assert.match(buildVisionWarning("model-a"), /Model model-a/);
  assert.match(buildVisionWarning(""), /Model ini/);
});
