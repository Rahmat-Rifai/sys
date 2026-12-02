import test from "node:test";
import assert from "node:assert/strict";
import "../src/core/floating-button.js";

const G = globalThis.ABAI_FLOATING_BUTTON;

test("clamp membatasi nilai ke rentang", () => {
  assert.equal(G.clamp(5, 0, 3), 3);
  assert.equal(G.clamp(-1, 0, 3), 0);
  assert.equal(G.clamp(2, 0, 3), 2);
});

test("isDrag memakai ambang 6 px", () => {
  assert.equal(G.isDrag(3, 4), false); // 5 px
  assert.equal(G.isDrag(5, 5), true);  // ~7.07 px
  assert.equal(G.isDrag(6, 0), false); // tepat 6 px tidak dianggap drag
});

test("clampPosition menahan tombol di dalam viewport", () => {
  const p = G.clampPosition({
    left: -50, top: 2000, width: 46, height: 46,
    viewportWidth: 1200, viewportHeight: 800,
  });
  assert.deepEqual(p, { left: 8, top: 746 });
});

test("panel di kanan bawah terbuka ke atas, rata kanan", () => {
  const p = G.choosePanelPlacement({
    triggerLeft: 1100, triggerTop: 700, triggerWidth: 46, triggerHeight: 46,
    panelWidth: 360, panelMaxHeight: 400,
    viewportWidth: 1200, viewportHeight: 800,
  });
  assert.deepEqual(p, { vertical: "above", align: "right", maxWidth: 360 });
});

test("panel di dekat atas terbuka ke bawah", () => {
  const p = G.choosePanelPlacement({
    triggerLeft: 600, triggerTop: 20, triggerWidth: 46, triggerHeight: 46,
    panelWidth: 360, panelMaxHeight: 400,
    viewportWidth: 1200, viewportHeight: 800,
  });
  assert.equal(p.vertical, "below");
});

test("panel di dekat kiri rata kiri dan lebarnya menyesuaikan", () => {
  const p = G.choosePanelPlacement({
    triggerLeft: 10, triggerTop: 400, triggerWidth: 46, triggerHeight: 46,
    panelWidth: 360, panelMaxHeight: 400,
    viewportWidth: 320, viewportHeight: 800,
  });
  assert.equal(p.align, "left");
  assert.equal(p.maxWidth, 300);
});

test("panel mengecil agar muat di viewport sempit", () => {
  const p = G.choosePanelPlacement({
    triggerLeft: 133, triggerTop: 200, triggerWidth: 46, triggerHeight: 46,
    panelWidth: 360, panelMaxHeight: 400,
    viewportWidth: 320, viewportHeight: 480,
  });
  assert.equal(p.align, "left");
  assert.equal(p.maxWidth, 177);
  assert.ok(133 + p.maxWidth <= 320);
});

test("sembunyi total menang atas gaya transparan", () => {
  assert.equal(G.resolveButtonState(false, "transparent"), "hidden");
  assert.equal(G.resolveButtonState(false, "visible"), "hidden");
  assert.equal(G.resolveButtonState(true, "transparent"), "transparent");
  assert.equal(G.resolveButtonState(true, "visible"), "visible");
  assert.equal(G.resolveButtonState(true, "apa-saja"), "visible");
});
