(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ABAI_FLOATING_BUTTON = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DRAG_THRESHOLD_PX = 6;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function isDrag(dx, dy, threshold = DRAG_THRESHOLD_PX) {
    return Math.hypot(dx, dy) > threshold;
  }

  function clampPosition(input) {
    const {
      left,
      top,
      width,
      height,
      viewportWidth,
      viewportHeight,
      margin = 8,
    } = input;
    return {
      left: clamp(left, margin, Math.max(margin, viewportWidth - width - margin)),
      top: clamp(top, margin, Math.max(margin, viewportHeight - height - margin)),
    };
  }

  function resolveButtonState(showFloatingButton, buttonStyle) {
    if (!showFloatingButton) {
      return "hidden";
    }
    return buttonStyle === "transparent" ? "transparent" : "visible";
  }

  function choosePanelPlacement(input) {
    const {
      triggerLeft,
      triggerTop,
      triggerWidth,
      triggerHeight,
      panelWidth,
      panelMaxHeight,
      viewportWidth,
      viewportHeight,
      gap = 10,
      minWidth = 200,
    } = input;

    const spaceAbove = triggerTop - gap;
    const spaceBelow = viewportHeight - (triggerTop + triggerHeight) - gap;
    const vertical =
      spaceAbove >= panelMaxHeight || spaceAbove >= spaceBelow ? "above" : "below";

    const spaceLeft = triggerLeft + triggerWidth;
    const spaceRight = viewportWidth - triggerLeft;
    const align = spaceLeft >= spaceRight ? "right" : "left";
    const available = (align === "right" ? spaceLeft : spaceRight) - gap;
    const maxWidth = Math.min(panelWidth, Math.max(minWidth, available));

    return { vertical, align, maxWidth };
  }

  return {
    DRAG_THRESHOLD_PX,
    clamp,
    isDrag,
    clampPosition,
    resolveButtonState,
    choosePanelPlacement,
  };
});
