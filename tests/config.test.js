import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, mergeConfig, normalizeConfig } from "../src/core/config.js";

test("buttonStyle default terlihat", () => {
  assert.equal(DEFAULT_CONFIG.buttonStyle, "visible");
  assert.equal(normalizeConfig({}).buttonStyle, "visible");
});

test("buttonStyle transparan dipertahankan", () => {
  assert.equal(normalizeConfig({ buttonStyle: "transparent" }).buttonStyle, "transparent");
});

test("buttonStyle tak dikenal jatuh ke visible", () => {
  assert.equal(normalizeConfig({ buttonStyle: "ghost" }).buttonStyle, "visible");
  assert.equal(normalizeConfig({ buttonStyle: 42 }).buttonStyle, "visible");
});

test("mergeConfig mempertahankan buttonStyle saat form disimpan", () => {
  const stored = normalizeConfig({ buttonStyle: "transparent", apiKey: "lama" });
  const merged = mergeConfig(stored, { apiKey: "baru", apiBaseUrl: "https://contoh.test/v1" });
  assert.equal(merged.buttonStyle, "transparent");
  assert.equal(merged.apiKey, "baru");
  assert.equal(merged.apiBaseUrl, "https://contoh.test/v1");
});

test("prompt default menjawab sesingkat mungkin", () => {
  assert.match(DEFAULT_CONFIG.systemPrompt, /sesingkat mungkin/i);
  assert.match(DEFAULT_CONFIG.systemPrompt, /pilihan A atau B/i);
  assert.match(DEFAULT_CONFIG.systemPrompt, /cukup jawab A atau B/i);
  assert.equal(normalizeConfig({}).systemPrompt, DEFAULT_CONFIG.systemPrompt);
});
