export const VISION_HINT =
  " Jika model tidak mendukung gambar, pilih model vision di Pengaturan.";

export function buildAskError(
  rawMessage,
  imageCount,
  fallback = "Terjadi kesalahan saat memanggil API."
) {
  const message =
    typeof rawMessage === "string" && rawMessage.trim().length > 0
      ? rawMessage.trim()
      : fallback;
  if (Number(imageCount) > 0 && /API error \((400|422)\)/.test(message)) {
    return message + VISION_HINT;
  }
  return message;
}
