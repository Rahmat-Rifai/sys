import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, normalizeConfig } from "../src/core/config.js";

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
