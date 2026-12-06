(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ABAI_CONTEXT = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STORAGE_KEY = "studyAssistantContext";
  const MAX_ENTRIES = 6;
  const MAX_TOTAL_CHARS = 6000;
  const MAX_QUESTION_CHARS = 3000;
  const MAX_ANSWER_CHARS = 1500;

  function truncate(value, max) {
    const text = String(value ?? "").trim();
    if (text.length <= max) {
      return text;
    }
    return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
  }

  function normalizeEntries(rawEntries) {
    const rows = [];
    for (const item of Array.isArray(rawEntries) ? rawEntries : []) {
      if (!item || typeof item !== "object") {
        continue;
      }
      const question = truncate(item.question, MAX_QUESTION_CHARS);
      const answer = truncate(item.answer, MAX_ANSWER_CHARS);
      if (!question || !answer) {
        continue;
      }
      const createdAt = Number(item.createdAt);
      rows.push({
        question,
        answer,
        createdAt: Number.isFinite(createdAt) && createdAt > 0 ? createdAt : 0,
      });
    }
    return rows.slice(-MAX_ENTRIES);
  }

  function formatEntries(entries) {
    const lines = [
      "Konteks soal sebelumnya (pakai hanya jika relevan dengan soal saat ini):",
    ];
    entries.forEach((entry, index) => {
      lines.push(`Soal ${index + 1}: ${entry.question}`);
      lines.push(`Jawaban ${index + 1}: ${entry.answer}`);
    });
    return lines.join("\n");
  }

  function trimToBudget(entries) {
    const rows = entries.slice();
    while (rows.length > 1 && formatEntries(rows).length > MAX_TOTAL_CHARS) {
      rows.shift();
    }
    return rows;
  }

  function normalizeState(raw) {
    const input = raw && typeof raw === "object" ? raw : {};
    return {
      version: 1,
      enabled: input.enabled === true,
      entries: trimToBudget(normalizeEntries(input.entries)),
    };
  }

  function toggleState(state, enabled) {
    const normalized = normalizeState(state);
    return {
      ...normalized,
      enabled: enabled === true,
    };
  }

  function clearEntries(state) {
    const normalized = normalizeState(state);
    return {
      ...normalized,
      entries: [],
    };
  }

  function appendEntry(state, question, answer, now = Date.now()) {
    const normalized = normalizeState(state);
    if (!normalized.enabled) {
      return normalized;
    }
    const cleanQuestion = truncate(question, MAX_QUESTION_CHARS);
    const cleanAnswer = truncate(answer, MAX_ANSWER_CHARS);
    if (!cleanQuestion || !cleanAnswer) {
      return normalized;
    }
    const createdAt = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    const entries = normalized.entries.slice();
    const last = entries[entries.length - 1];
    if (last && last.question === cleanQuestion) {
      entries[entries.length - 1] = {
        ...last,
        answer: cleanAnswer,
        createdAt,
      };
    } else {
      entries.push({
        question: cleanQuestion,
        answer: cleanAnswer,
        createdAt,
      });
    }
    return {
      ...normalized,
      entries: trimToBudget(entries.slice(-MAX_ENTRIES)),
    };
  }

  function formatContextForPrompt(state) {
    const normalized = normalizeState(state);
    if (!normalized.enabled || normalized.entries.length === 0) {
      return "";
    }
    return formatEntries(normalized.entries);
  }

  function contextMeta(state) {
    const normalized = normalizeState(state);
    if (!normalized.enabled) {
      return "";
    }
    return normalized.entries.length > 0
      ? `Konteks: ${normalized.entries.length} soal`
      : "Konteks aktif";
  }

  function hashText(value) {
    const text = String(value ?? "");
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function imageQuestionLabel(pageTitle, images) {
    const list = Array.isArray(images) ? images : [];
    const parts = list.map((image) => {
      const label = image && typeof image.label === "string" ? image.label : "";
      const source =
        image && typeof image.dataUrl === "string"
          ? image.dataUrl
          : image && typeof image.url === "string"
            ? image.url
            : "";
      return `${label}|${source.slice(0, 200000)}`;
    });
    const title =
      typeof pageTitle === "string" ? pageTitle.trim().slice(0, 200) : "";
    return `[soal bergambar] #${hashText(`${title}\n${parts.join("\n")}`)}`;
  }

  return {
    STORAGE_KEY,
    MAX_ENTRIES,
    MAX_TOTAL_CHARS,
    MAX_QUESTION_CHARS,
    MAX_ANSWER_CHARS,
    normalizeState,
    toggleState,
    clearEntries,
    appendEntry,
    formatContextForPrompt,
    contextMeta,
    imageQuestionLabel,
  };
});
