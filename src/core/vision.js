const TEXT_ONLY_MODEL_PATTERNS = [
  /^coa$/,
  /^coa\/deepseek(?:$|[-/])/,
  /^deepseek(?:$|[-/])/,
];

export function modelSupportsVision(model) {
  const id = typeof model === "string" ? model.trim().toLowerCase() : "";
  if (!id) {
    return false;
  }
  return !TEXT_ONLY_MODEL_PATTERNS.some((pattern) => pattern.test(id));
}

export function buildVisionWarning(model) {
  const name = typeof model === "string" && model.trim().length > 0 ? model.trim() : "ini";
  return `Model ${name} tidak mendukung gambar. Gambar tidak dikirim; jawaban memakai teks halaman saja. Isi model vision di Setelan jika perlu.`;
}

export function imageRequestPlan(config, imageCount) {
  const count = Math.max(0, Math.trunc(Number(imageCount) || 0));
  const textModel =
    config && typeof config.model === "string" ? config.model.trim() : "";
  if (count === 0) {
    return { sendImages: false, model: textModel, warning: "" };
  }
  if (modelSupportsVision(textModel)) {
    return { sendImages: true, model: textModel, warning: "" };
  }
  const visionModel =
    config && typeof config.visionModel === "string" ? config.visionModel.trim() : "";
  if (modelSupportsVision(visionModel)) {
    return { sendImages: true, model: visionModel, warning: "" };
  }
  return {
    sendImages: false,
    model: textModel,
    warning: buildVisionWarning(visionModel || textModel),
  };
}
