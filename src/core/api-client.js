import { validateConfigForRequest } from "./config.js";

export const REQUEST_TIMEOUT_MS = 60_000;

export function buildEndpointUrl(apiBaseUrl) {
  const trimmed = String(apiBaseUrl ?? "").trim().replace(/\/+$/, "");
  try {
    const u = new URL(trimmed);
    if (u.pathname.replace(/\/+$/, "").endsWith("/chat/completions")) {
      return trimmed;
    }
  } catch {
    if (trimmed.endsWith("/chat/completions")) {
      return trimmed;
    }
  }
  return `${trimmed}/chat/completions`;
}

export function buildRequestBody(config, messages, options = {}) {
  const omitTemperature = Boolean(options.omitTemperature) || Boolean(config.reasoningEffort);
  const body = {
    model: config.model,
    messages,
  };
  if (!omitTemperature) {
    body.temperature = 0.3;
  }
  if (config.reasoningEffort) {
    body.reasoning_effort = config.reasoningEffort;
  }
  return body;
}

export function extractAnswerFromResponse(json) {
  const choice = json?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === "string") {
    return content.trim();
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === "string" ? part : typeof part?.text === "string" ? part.text : ""))
      .map((s) => s.trim())
      .filter(Boolean)
      .join("\n")
      .trim();
  }
  return "";
}

function isNgrokHost(endpoint) {
  try {
    const host = new URL(endpoint).hostname.toLowerCase();
    return host.endsWith(".ngrok-free.dev") || host.endsWith(".ngrok-free.app") || host.endsWith(".ngrok.io");
  } catch {
    return false;
  }
}

export function parseApiResponseJson(rawText) {
  if (typeof rawText !== "string") {
    return null;
  }
  const trimmed = rawText.trim();
  if (!trimmed) {
    return null;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    // Some proxies (e.g. 9router + coarena) append trailing `data: [DONE]` after a non-streaming JSON body.
    const withoutDone = trimmed.replace(/\s*data:\s*\[DONE\]\s*$/i, "").trim();
    if (withoutDone && withoutDone !== trimmed) {
      try {
        return JSON.parse(withoutDone);
      } catch {
        // Fall through
      }
    }
    return null;
  }
}

async function postOnce(endpoint, apiKey, body, fetchImpl, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  if (isNgrokHost(endpoint)) {
    headers["ngrok-skip-browser-warning"] = "true";
  }

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error("Permintaan ke API melewati batas waktu (timeout). Coba lagi.");
    }
    throw new Error(`Gagal menghubungi API: ${err?.message || "gangguan jaringan"}`);
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text();
  const parsed = parseApiResponseJson(rawText);
  return { response, rawText, parsed };
}

export async function askModel(config, messages, fetchImpl = fetch, timeoutMs = REQUEST_TIMEOUT_MS) {
  const validationError = validateConfigForRequest(config);
  if (validationError) {
    throw new Error(validationError);
  }

  const endpoint = buildEndpointUrl(config.apiBaseUrl);
  let body = buildRequestBody(config, messages);
  let { response, rawText, parsed } = await postOnce(endpoint, config.apiKey, body, fetchImpl, timeoutMs);

  if (
    !response.ok &&
    response.status === 400 &&
    "temperature" in body &&
    /temperature/i.test(parsed?.error?.message || parsed?.message || rawText)
  ) {
    body = buildRequestBody(config, messages, { omitTemperature: true });
    ({ response, rawText, parsed } = await postOnce(endpoint, config.apiKey, body, fetchImpl, timeoutMs));
  }

  if (!response.ok) {
    const apiMsg = parsed?.error?.message || parsed?.message || rawText.slice(0, 180) || "Kesalahan server";
    throw new Error(`API error (${response.status}): ${apiMsg}`);
  }

  if (!parsed || typeof parsed !== "object") {
    const snippet = rawText.trim().slice(0, 100);
    throw new Error(
      `Respons API bukan JSON valid (periksa API Base URL)${snippet ? `: ${snippet}` : ""}`
    );
  }

  if (parsed.error) {
    const errMsg = parsed.error.message || JSON.stringify(parsed.error);
    throw new Error(`API error: ${errMsg}`);
  }

  const refusal = parsed?.choices?.[0]?.message?.refusal;
  if (typeof refusal === "string" && refusal.trim().length > 0) {
    throw new Error(`Model menolak menjawab: ${refusal.trim()}`);
  }

  const answer = extractAnswerFromResponse(parsed);
  if (!answer) {
    throw new Error("Model tidak mengembalikan isi jawaban. Periksa nama model atau format respons router.");
  }
  return answer;
}
