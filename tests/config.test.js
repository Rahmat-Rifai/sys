import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, mergeConfig, normalizeConfig } from "../src/core/config.js";

test("apiBaseUrl default kosong agar user mengisi endpoint sendiri", () => {
  assert.equal(DEFAULT_CONFIG.apiBaseUrl, "");
  assert.equal(normalizeConfig({}).apiBaseUrl, "");
});

test("config tidak lagi menyimpan pengaturan tombol melayang", () => {
  const cfg = normalizeConfig({ showFloatingButton: false, buttonStyle: "transparent" });
  assert.equal("showFloatingButton" in cfg, false);
  assert.equal("buttonStyle" in cfg, false);
});

test("prompt default menjawab sesingkat mungkin", () => {
  assert.match(DEFAULT_CONFIG.systemPrompt, /sesingkat mungkin/i);
  assert.match(DEFAULT_CONFIG.systemPrompt, /pilihan A atau B/i);
  assert.match(DEFAULT_CONFIG.systemPrompt, /cukup jawab A atau B/i);
  assert.equal(normalizeConfig({}).systemPrompt, DEFAULT_CONFIG.systemPrompt);
});

test("includeImages default mati", () => {
  assert.equal(DEFAULT_CONFIG.includeImages, false);
  assert.equal(normalizeConfig({}).includeImages, false);
});

test("includeImages true dipertahankan dan nilai lain jadi false", () => {
  assert.equal(normalizeConfig({ includeImages: true }).includeImages, true);
  assert.equal(normalizeConfig({ includeImages: "true" }).includeImages, false);
  assert.equal(normalizeConfig({ includeImages: 1 }).includeImages, false);
});

test("mergeConfig mempertahankan includeImages saat form disimpan", () => {
  const stored = normalizeConfig({ includeImages: true, apiKey: "lama" });
  const merged = mergeConfig(stored, { apiKey: "baru" });
  assert.equal(merged.includeImages, true);
  assert.equal(merged.apiKey, "baru");
});

test("visionModel default coa/gpt-6-luna dan bisa diubah", () => {
  assert.equal(DEFAULT_CONFIG.visionModel, "coa/gpt-6-luna");
  assert.equal(normalizeConfig({}).visionModel, "coa/gpt-6-luna");
  assert.equal(
    normalizeConfig({ visionModel: " coa/gemini-3-8-flash " }).visionModel,
    "coa/gemini-3-8-flash"
  );
});

test("mergeConfig mempertahankan visionModel saat form disimpan", () => {
  const stored = normalizeConfig({ visionModel: "coa/gemini-3-8-flash" });
  const merged = mergeConfig(stored, { apiKey: "baru" });
  assert.equal(merged.visionModel, "coa/gemini-3-8-flash");
});
