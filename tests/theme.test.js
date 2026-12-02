import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const files = ["../src/content.js", "../popup.html", "../options.html"]
  .map((p) => readFileSync(new URL(p, import.meta.url), "utf8"))
  .join("\n");

const palette = {
  paper: "#F7F5F0",
  surface: "#FFFDF9",
  ink: "#1C1B18",
  muted: "#6B665C",
  accent: "#A33A1F",
  border: "#8A8377",
  error: "#B42318",
  success: "#2F6B4F",
};

function luminance(hex) {
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("semua permukaan memakai palet paper-ink", () => {
  for (const color of Object.values(palette)) {
    assert.ok(files.toLowerCase().includes(color.toLowerCase()), color);
  }
  for (const old of ["#0f172a", "#2563eb", "#1e293b", "#334155", "#dc2626"]) {
    assert.ok(!files.toLowerCase().includes(old), old);
  }
  assert.ok(!files.toLowerCase().includes("linear-gradient"));
});

test("kontras teks dan border memenuhi ambang", () => {
  assert.ok(contrast(palette.ink, palette.paper) >= 15);
  assert.ok(contrast(palette.muted, palette.paper) >= 4.5);
  assert.ok(contrast(palette.accent, palette.paper) >= 4.5);
  assert.ok(contrast("#FFFFFF", palette.ink) >= 4.5);
  assert.ok(contrast("#FFFFFF", palette.accent) >= 4.5);
  assert.ok(contrast(palette.error, palette.paper) >= 4.5);
  assert.ok(contrast(palette.success, palette.paper) >= 4.5);
  assert.ok(contrast(palette.border, palette.paper) >= 3);
});
