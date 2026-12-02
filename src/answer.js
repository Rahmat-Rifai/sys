const LAST_ANSWER_KEY = "studyAssistantLastAnswer";

const noticeEl = document.getElementById("notice");
const metaEl = document.getElementById("meta");
const answerEl = document.getElementById("answer");
const copyBtn = document.getElementById("copyBtn");

let answerText = "";

function setNotice(text) {
  const message = typeof text === "string" ? text.trim() : "";
  noticeEl.textContent = message;
  noticeEl.classList.toggle("show", message.length > 0);
}

async function copyAnswer() {
  if (!answerText) return;
  let ok = false;
  try {
    await navigator.clipboard.writeText(answerText);
    ok = true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = answerText;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    ta.style.top = "0";
    document.body.appendChild(ta);
    try {
      ta.select();
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    } finally {
      ta.remove();
    }
  }
  copyBtn.textContent = ok ? "Tersalin!" : "Gagal menyalin";
  setTimeout(() => {
    copyBtn.textContent = "Salin jawaban";
  }, 1500);
}

async function init() {
  copyBtn.addEventListener("click", copyAnswer);

  let saved = null;
  try {
    const stored = await chrome.storage.session.get(LAST_ANSWER_KEY);
    saved = stored?.[LAST_ANSWER_KEY] || null;
  } catch {
    saved = null;
  }

  if (!saved || typeof saved.answer !== "string" || saved.answer.length === 0) {
    answerEl.classList.add("empty");
    answerEl.textContent = "Belum ada jawaban. Buka popup Ask AI dan tekan Baca & jelaskan.";
    copyBtn.disabled = true;
    return;
  }

  answerText = saved.answer;
  answerEl.textContent = answerText;
  metaEl.textContent = typeof saved.meta === "string" ? saved.meta : "";
  setNotice(saved.notice);
}

init();
