import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const content = readFileSync(new URL("../src/content.js", import.meta.url), "utf8");
const popupHtml = readFileSync(new URL("../popup.html", import.meta.url), "utf8");
const optionsHtml = readFileSync(new URL("../options.html", import.meta.url), "utf8");

function styleBlock(html, label) {
  const match = html.match(/<style[^>]*>([\s\S]*?)<\/style>/);
  assert.ok(match, `blok style ${label} tidak ditemukan`);
  return match[1];
}

function contentStyle(js) {
  const match = js.match(/style\.textContent = `([\s\S]*?)`;/);
  assert.ok(match, "style.textContent di content.js tidak ditemukan");
  return match[1];
}

const contentCss = contentStyle(content);
const popupCss = styleBlock(popupHtml, "popup");
const optionsCss = styleBlock(optionsHtml, "options");

function declarations(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`));
  assert.ok(match, `selector ${selector} tidak ditemukan`);
  const decls = {};
  for (const part of match[1].split(";")) {
    const idx = part.indexOf(":");
    if (idx < 0) continue;
    decls[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  return decls;
}

function color(css, selector, property) {
  const value = declarations(css, selector)[property];
  assert.match(value ?? "", /^#[0-9A-Fa-f]{6}$/, `${selector} ${property} bukan warna hex`);
  return value;
}

function borderColor(css, selector) {
  const decls = declarations(css, selector);
  if (decls["border-color"]) return decls["border-color"];
  const match = (decls.border ?? "").match(/#[0-9A-Fa-f]{6}/);
  assert.ok(match, `${selector} tidak punya border-color`);
  return match[0];
}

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

function assertTextContrast(css, selector, fgProperty, bgSelector, label) {
  const fg = color(css, selector, fgProperty);
  const bg = color(css, bgSelector, "background");
  assert.ok(
    contrast(fg, bg) >= 4.5,
    `${label}: ${fg} di ${bg} hanya ${contrast(fg, bg).toFixed(2)}:1`
  );
}

test("panel memakai warna paper-ink yang benar", () => {
  assert.equal(color(contentCss, ".panel", "background"), "#FFFDF9");
  assert.equal(color(contentCss, ".trigger", "background"), "#1C1B18");
  assert.equal(color(contentCss, ".trigger", "color"), "#FFFFFF");
});

test("kontras teks panel dihitung dari CSS asli", () => {
  assertTextContrast(contentCss, ".body", "color", ".body", "teks jawaban");
  assertTextContrast(contentCss, ".footer", "color", ".footer", "meta footer");
  assertTextContrast(contentCss, ".mini-toggle", "color", ".footer", "label transparan");
  assertTextContrast(contentCss, ".trigger", "color", ".trigger", "teks tombol melayang");
  assertTextContrast(contentCss, ".body.error", "color", ".body", "teks error panel");
});

test("kontras teks popup dihitung dari CSS asli", () => {
  assertTextContrast(popupCss, "body", "color", "body", "teks popup");
  assertTextContrast(popupCss, ".sub", "color", "body", "sub popup");
  assertTextContrast(popupCss, ".status.ok", "color", "body", "status siap");
  assertTextContrast(popupCss, ".status.warn", "color", "body", "status error");
  assertTextContrast(popupCss, ".primary", "color", ".primary", "tombol utama popup");
  const answerFg = color(popupCss, "body", "color");
  const answerBg = color(popupCss, ".answer", "background");
  assert.ok(
    contrast(answerFg, answerBg) >= 4.5,
    `teks jawaban popup: ${answerFg} di ${answerBg} hanya ${contrast(answerFg, answerBg).toFixed(2)}:1`
  );
  const border = borderColor(popupCss, ".secondary");
  assert.ok(
    contrast(border, color(popupCss, "body", "background")) >= 3,
    `border tombol sekunder popup hanya ${contrast(border, color(popupCss, "body", "background")).toFixed(2)}:1`
  );
});

test("kontras teks dan border options dihitung dari CSS asli", () => {
  assertTextContrast(optionsCss, "body", "color", "body", "teks options");
  assertTextContrast(optionsCss, ".sub", "color", "body", "sub options");
  assertTextContrast(optionsCss, ".feedback.ok", "color", "body", "feedback sukses");
  assertTextContrast(optionsCss, ".feedback.err", "color", "body", "feedback error");
  assertTextContrast(optionsCss, ".primary", "color", ".primary", "tombol simpan");

  const inputBorder = borderColor(optionsCss, 'input[type="text"], input[type="url"], input[type="password"], select, textarea');
  const inputBg = color(optionsCss, 'input[type="text"], input[type="url"], input[type="password"], select, textarea', "background");
  assert.ok(
    contrast(inputBorder, inputBg) >= 3,
    `border input options hanya ${contrast(inputBorder, inputBg).toFixed(2)}:1`
  );
});

test("tidak ada warna lama, gradien, atau sparkle di UI", () => {
  const files = content + popupHtml + optionsHtml;
  for (const old of [
    "#0F172A",
    "#1E293B",
    "#334155",
    "#2563EB",
    "#DC2626",
    "#F8FAFC",
    "#94A3B8",
    "#475569",
    "#CBD5E1",
    "#F1F5F9",
    "#E2E8F0",
    "#FCA5A5",
    "#86EFAC",
  ]) {
    assert.ok(!files.toLowerCase().includes(old.toLowerCase()), old);
  }
  assert.ok(!files.toLowerCase().includes("linear-gradient"));
  assert.ok(!content.includes("M12 2.5"), "path sparkle lama masih ada");
});
