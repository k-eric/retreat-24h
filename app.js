const RETREAT_BLOCKS = [
  { startHour: 0, durationHours: 1, title: "Setup & Transition", note: "Airplane mode, notebook, water, Part A worship." },
  { startHour: 1, durationHours: 2, title: "Phase 1: Stillness & Surrender", note: "15-20 min breath/prayer release, lament journal, Part B soaking." },
  { startHour: 3, durationHours: 4, title: "Phase 2: Ebenezer Reflection", note: "Month-by-month audit, 10+ testimonies (Psalm 65:11, 1 Sam 7:12)." },
  { startHour: 7, durationHours: 1.5, title: "Rest & Light Reset", note: "Sleep/nap or slow walk; zero feeds." },
  { startHour: 8.5, durationHours: 4, title: "Phase 3: Appraisal & Repentance", note: "Spiritual, habit, relationship, and stewardship inventory." },
  { startHour: 12.5, durationHours: 1.5, title: "Midday Meal & Word", note: "Simple meal; Selman sermons." },
  { startHour: 14, durationHours: 4, title: "Phase 4: Vision & Consecration", note: "Matt 6:33 & Isa 43:18-19; 3-5 prayer targets." },
  { startHour: 18, durationHours: 3, title: "Evening Soaking & Altar", note: "Part C declarations and continuous prayer." },
  { startHour: 21, durationHours: 2, title: "Blueprint Synthesis", note: "1-page summary: 1 verse, 3 priorities, 1 weekly habit." },
  { startHour: 23, durationHours: 1, title: "Seal & Re-Entry", note: "Spoken consecration and Day-1 phone boundaries." }
];

const STORAGE_KEYS = {
  journalPrefix: "retreat_24h_journal_",
  startTime: "retreat_24h_start_time"
};

let currentBlockIndex = 0;
let remainingSeconds = RETREAT_BLOCKS[0].durationHours * 3600;
let timerInterval = null;
let activePhase = "phase1";

const startTimeInput = document.getElementById("start-time");
const exportIcsBtn = document.getElementById("export-ics-btn");
const blockSelect = document.getElementById("block-select");
const activeBlockTitle = document.getElementById("active-block-title");
const timerDisplay = document.getElementById("timer-display");
const startPauseBtn = document.getElementById("start-pause-btn");
const resetTimerBtn = document.getElementById("reset-timer-btn");
const journalInput = document.getElementById("journal-input");
const saveStatus = document.getElementById("save-status");
const tabButtons = document.querySelectorAll(".tab-btn");

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(safe / 3600)).padStart(2, "0");
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

function formatIcsUtc(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function buildIcsContent(startDate) {
  const dtStamp = formatIcsUtc(new Date());
  const events = RETREAT_BLOCKS.map((block, index) => {
    const start = new Date(startDate.getTime() + block.startHour * 3600 * 1000);
    const end = new Date(start.getTime() + block.durationHours * 3600 * 1000);
    return [
      "BEGIN:VEVENT",
      `UID:retreat-24h-${index}-${start.getTime()}@local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatIcsUtc(start)}`,
      `DTEND:${formatIcsUtc(end)}`,
      `SUMMARY:${escapeIcsText(block.title)}`,
      `DESCRIPTION:${escapeIcsText(block.note)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Retreat phase starting in 5 minutes",
      "TRIGGER:-PT5M",
      "END:VALARM",
      "END:VEVENT"
    ].join("\r\n");
  });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Retreat 24H Companion//EN",
    ...events,
    "END:VCALENDAR"
  ].join("\r\n");
}

function downloadIcsAlerts() {
  const rawValue = startTimeInput.value;
  const startDate = rawValue ? new Date(rawValue) : new Date();
  if (Number.isNaN(startDate.getTime())) return;

  localStorage.setItem(STORAGE_KEYS.startTime, rawValue);
  const icsContent = buildIcsContent(startDate);
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "retreat-24h-alerts.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function renderTimerUI() {
  const block = RETREAT_BLOCKS[currentBlockIndex];
  activeBlockTitle.textContent = `${block.title} - ${block.note}`;
  timerDisplay.textContent = formatDuration(remainingSeconds);
  blockSelect.value = String(currentBlockIndex);
}

function toggleTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    startPauseBtn.textContent = "Start";
    return;
  }

  startPauseBtn.textContent = "Pause";
  timerInterval = setInterval(() => {
    remainingSeconds -= 1;
    if (remainingSeconds <= 0) {
      if (currentBlockIndex < RETREAT_BLOCKS.length - 1) {
        currentBlockIndex += 1;
        remainingSeconds = RETREAT_BLOCKS[currentBlockIndex].durationHours * 3600;
      } else {
        remainingSeconds = 0;
        clearInterval(timerInterval);
        timerInterval = null;
        startPauseBtn.textContent = "Start";
      }
    }
    renderTimerUI();
  }, 1000);
}

function resetTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  startPauseBtn.textContent = "Start";
  remainingSeconds = RETREAT_BLOCKS[currentBlockIndex].durationHours * 3600;
  renderTimerUI();
}

function initBlockSelect() {
  RETREAT_BLOCKS.forEach((block, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = `Block ${index + 1}: ${block.title} (${block.durationHours}h)`;
    blockSelect.appendChild(option);
  });

  blockSelect.addEventListener("change", (event) => {
    currentBlockIndex = Number(event.target.value);
    resetTimer();
  });
}

function initJournal() {
  const loadPhase = (phase) => {
    activePhase = phase;
    journalInput.value = localStorage.getItem(STORAGE_KEYS.journalPrefix + phase) || "";
    tabButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.phase === phase);
    });
  };

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => loadPhase(btn.dataset.phase));
  });

  journalInput.addEventListener("input", () => {
    localStorage.setItem(STORAGE_KEYS.journalPrefix + activePhase, journalInput.value);
    saveStatus.textContent = "Saved locally.";
  });

  loadPhase(activePhase);
}

function initStartTime() {
  const saved = localStorage.getItem(STORAGE_KEYS.startTime);
  if (saved) {
    startTimeInput.value = saved;
    return;
  }
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  startTimeInput.value = now.toISOString().slice(0, 16);
}

registerServiceWorker();
initStartTime();
initBlockSelect();
initJournal();
renderTimerUI();

exportIcsBtn.addEventListener("click", downloadIcsAlerts);
startPauseBtn.addEventListener("click", toggleTimer);
resetTimerBtn.addEventListener("click", resetTimer);
function initChecklistAndBlueprint() {
  const checkboxes = document.querySelectorAll("[data-check]");
  checkboxes.forEach((box) => {
    const key = "retreat_24h_check_" + box.dataset.check;
    box.checked = localStorage.getItem(key) === "true";
    box.addEventListener("change", () => {
      localStorage.setItem(key, String(box.checked));
    });
  });

  const sermonBox = document.getElementById("sermon-takeaway");
  const sermonKey = "retreat_24h_sermon_takeaway";
  sermonBox.value = localStorage.getItem(sermonKey) || "";
  sermonBox.addEventListener("input", () => {
    localStorage.setItem(sermonKey, sermonBox.value);
  });

  const copyBtn = document.getElementById("copy-blueprint-btn");
  const printBtn = document.getElementById("print-blueprint-btn");
  const copyStatus = document.getElementById("copy-status");

  copyBtn.addEventListener("click", async () => {
    const summary = [
      "24-HOUR RETREAT BLUEPRINT",
      "",
      "PHASE 1: STILLNESS & SURRENDER",
      localStorage.getItem(STORAGE_KEYS.journalPrefix + "phase1") || "(empty)",
      "",
      "PHASE 2: EBENEZER REFLECTION",
      localStorage.getItem(STORAGE_KEYS.journalPrefix + "phase2") || "(empty)",
      "",
      "PHASE 3: APPRAISAL & REPENTANCE",
      localStorage.getItem(STORAGE_KEYS.journalPrefix + "phase3") || "(empty)",
      "",
      "PHASE 4: VISION & CONSECRATION",
      localStorage.getItem(STORAGE_KEYS.journalPrefix + "phase4") || "(empty)",
      "",
      "SERMON TAKEAWAY",
      sermonBox.value || "(empty)"
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      copyStatus.textContent = "Blueprint copied to clipboard.";
    } catch {
      copyStatus.textContent = "Could not copy automatically. Use Print / Save PDF.";
    }
  });

  printBtn.addEventListener("click", () => window.print());
}

initChecklistAndBlueprint();