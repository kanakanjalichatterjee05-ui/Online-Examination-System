"use strict";

/* =========================================================
   1. SETTINGS, STORAGE KEYS AND STATE
   ========================================================= */
const ACTIVE_KEY = "eds_active_attempt";   // exam currently in progress
const RECORDS_KEY = "eds_exam_records";    // completed exams
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CERT_PATTERN = /^CERT-\d{4}-[A-Z0-9]{8}$/;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I (easy to read)
const VIEW_NAMES = ["register", "exam", "result", "certificate", "records", "verify"];

let activeAttempt = null;     // the exam in progress (null when none)
let timerId = null;           // id of the running timer
let isSubmitting = false;     // stops double submission
let currentIndex = 0;         // question currently shown
let viewedAttemptId = null;   // attempt shown on the result page
let messageTimeoutId = null;

/* =========================================================
   2. SMALL HELPER FUNCTIONS
   ========================================================= */
function $(id) {
  return document.getElementById(id);
}

// Creates an element and sets its text safely (textContent never runs HTML).
function makeElement(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function pad(number) {
  return String(number).padStart(2, "0");
}

function formatDate(milliseconds) {
  return new Date(milliseconds).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

function formatTime(milliseconds) {
  return new Date(milliseconds).toLocaleTimeString("en-GB");
}

function formatDuration(totalSeconds) {
  return Math.floor(totalSeconds / 60) + " min " + pad(totalSeconds % 60) + " sec";
}

function showMessage(text) {
  const bar = $("message-bar");
  bar.textContent = text;
  bar.hidden = false;
  clearTimeout(messageTimeoutId);
  messageTimeoutId = setTimeout(function () { bar.hidden = true; }, 8000);
}

function showView(name) {
  VIEW_NAMES.forEach(function (viewName) {
    $("view-" + viewName).hidden = viewName !== name;
  });
  document.querySelectorAll(".nav-button").forEach(function (button) {
    button.classList.toggle("active", button.dataset.view === name);
  });
  window.scrollTo(0, 0);
}

/* =========================================================
   3. RANDOM NUMBERS AND SHUFFLING
   ========================================================= */
// Returns a random whole number from 0 to max - 1, using the browser's
// secure random generator (crypto.getRandomValues). The loop removes
// "modulo bias" so every number is equally likely.
function randomInt(max) {
  if (window.crypto && window.crypto.getRandomValues) {
    const limit = Math.floor(4294967296 / max) * max;
    const buffer = new Uint32Array(1);
    let value;
    do {
      window.crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return value % max;
  }
  return Math.floor(Math.random() * max); // fallback for very old browsers
}

// Fisher-Yates shuffle: walks from the end of the list and swaps each item
// with a randomly chosen item at or before it. Returns a NEW shuffled list.
function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

function randomCode(length) {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[randomInt(CODE_CHARS.length)];
  }
  return code;
}

function datePart(milliseconds) {
  const d = new Date(milliseconds);
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
}

/* =========================================================
   4. STORAGE (localStorage) AND INTEGRITY CHECKSUM
   ========================================================= */
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    showMessage("Your browser could not save data (storage may be full or blocked).");
    return false;
  }
}

function getRecords() {
  const records = readStorage(RECORDS_KEY, []);
  return Array.isArray(records) ? records : [];
}

function getStoredRecord(attemptId) {
  return getRecords().find(function (record) { return record.attemptId === attemptId; }) || null;
}

function saveRecordLocally(record) {
  const records = getRecords();
  if (records.some(function (r) { return r.attemptId === record.attemptId; })) return true; // never save twice
  records.push(record);
  return writeStorage(RECORDS_KEY, records);
}

// SHA-256 fingerprint of a text. Used to detect if saved data was edited.
async function sha256(text) {
  if (window.crypto && window.crypto.subtle) {
    const bytes = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest)).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
  }
  let hash = 0; // simple fallback if SHA-256 is not available
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return "basic-" + hash.toString(16);
}

function checksumText(record) {
  return [record.attemptId, record.name, record.email, record.correct, record.total,
    record.percentage, record.passed, record.certificateId || "", record.submittedAt, "EDS-v1"].join("|");
}

/* =========================================================
   5. RESULT CALCULATION
   ========================================================= */
// items = [{ selected: number or null, correctIndex: number }, ...]
function calculateResult(items) {
  let correct = 0, incorrect = 0, unanswered = 0;
  items.forEach(function (item) {
    if (item.selected === null || item.selected === undefined) unanswered++;
    else if (item.selected === item.correctIndex) correct++;
    else incorrect++;
  });
  const total = items.length;
  // Percentage = (Correct Answers / Total Questions) x 100
  const percentage = total === 0 ? 0 : Math.round((correct / total) * 10000) / 100;
  const passed = total > 0 && correct * 100 >= EXAM_CONFIG.passPercent * total;
  return { total: total, correct: correct, incorrect: incorrect, unanswered: unanswered, percentage: percentage, passed: passed };
}

// Re-calculates everything from the saved answers and checks the checksum.
// The certificate depends on THIS check, never on text shown on the screen.
async function checkRecordIntegrity(record) {
  if (!record || !Array.isArray(record.review) || record.review.length === 0) return false;
  const result = calculateResult(record.review);
  if (result.correct !== record.correct || result.total !== record.total ||
      result.percentage !== record.percentage || result.passed !== record.passed) return false;
  if (record.passed && !record.certificateId) return false;
  const expected = await sha256(checksumText(record));
  return expected === record.checksum;
}

async function isCertificateAllowed(record) {
  if (!(await checkRecordIntegrity(record))) return false;
  return calculateResult(record.review).passed && Boolean(record.certificateId);
}

/* =========================================================
   6. OPTIONAL BACKEND (Supabase through plain fetch)
   ========================================================= */
const Backend = {
  get enabled() {
    const b = EXAM_CONFIG.backend;
    return b.provider === "supabase" && Boolean(b.supabaseUrl) && Boolean(b.supabaseAnonKey);
  },
  headers() {
    return {
      "Content-Type": "application/json",
      "apikey": EXAM_CONFIG.backend.supabaseAnonKey,
      "Authorization": "Bearer " + EXAM_CONFIG.backend.supabaseAnonKey
    };
  },
  async saveRecord(record) {
    const row = {
      attempt_id: record.attemptId,
      candidate_name: record.name,
      candidate_email: record.email,
      institution: record.institution,
      course: record.course,
      exam_name: record.examName,
      started_at: new Date(record.startedAt).toISOString(),
      submitted_at: new Date(record.submittedAt).toISOString(),
      time_taken_seconds: record.timeTakenSeconds,
      total_questions: record.total,
      correct_answers: record.correct,
      incorrect_answers: record.incorrect,
      unanswered_questions: record.unanswered,
      percentage: record.percentage,
      passed: record.passed,
      certificate_id: record.certificateId,
      checksum: record.checksum
    };
    const headers = Object.assign({ "Prefer": "return=minimal" }, this.headers());
    const response = await fetch(EXAM_CONFIG.backend.supabaseUrl + "/rest/v1/exam_records", {
      method: "POST", headers: headers, body: JSON.stringify(row)
    });
    // 409 means "already saved", which is fine
    if (!response.ok && response.status !== 409) throw new Error("HTTP " + response.status);
  },
  async verifyCertificate(certificateId) {
    const response = await fetch(EXAM_CONFIG.backend.supabaseUrl + "/rest/v1/rpc/verify_certificate", {
      method: "POST", headers: this.headers(), body: JSON.stringify({ p_certificate_id: certificateId })
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response.json();
  }
};

// Sends records that are not yet in the database. Safe to call many times.
async function syncPendingRecords() {
  if (!Backend.enabled) return;
  const records = getRecords();
  let changed = false;
  for (const record of records) {
    if (record.synced) continue;
    try {
      await Backend.saveRecord(record);
      record.synced = true;
      changed = true;
    } catch (error) {
      console.warn("Database sync failed:", error.message);
      break; // try again next time
    }
  }
  if (changed) writeStorage(RECORDS_KEY, records);
  if (viewedAttemptId) updateRecordStatus();
}

/* =========================================================
   7. REGISTRATION AND STARTING THE EXAM
   ========================================================= */
function readRegistrationForm() {
  return {
    name: $("input-name").value.trim(),
    email: $("input-email").value.trim(),
    institution: $("input-institution").value.trim(),
    course: $("input-course").value.trim()
  };
}

function validateCandidate(candidate) {
  const errors = {};
  if (candidate.name.length < 2) errors.name = "Please enter your full name.";
  if (!candidate.email) errors.email = "Please enter your email address.";
  else if (!EMAIL_PATTERN.test(candidate.email)) errors.email = "Please enter a valid email, like name@example.com.";
  if (!candidate.institution) errors.institution = "Please enter your institution or college name.";
  if (!candidate.course) errors.course = "Please enter your course or department.";
  return errors;
}

function showFieldErrors(errors) {
  ["name", "email", "institution", "course"].forEach(function (field) {
    $("error-" + field).textContent = errors[field] || "";
    $("input-" + field).setAttribute("aria-invalid", errors[field] ? "true" : "false");
  });
}

// Picks random questions, then shuffles each question's options.
// The correct answer is tracked with isCorrect, so it is still identified after shuffling.
function buildRandomExam() {
  const chosen = shuffle(QUESTION_BANK).slice(0, EXAM_CONFIG.questionsPerExam);
  return chosen.map(function (q) {
    const mixed = shuffle(q.options.map(function (text, index) {
      return { text: text, isCorrect: index === q.answer };
    }));
    return {
      id: q.id,
      topic: q.topic,
      text: q.text,
      options: mixed.map(function (o) { return o.text; }),
      correctIndex: mixed.findIndex(function (o) { return o.isCorrect; }),
      explanation: q.explanation,
      notes: q.notes
    };
  });
}

function handleStart(event) {
  event.preventDefault();
  const candidate = readRegistrationForm();
  const errors = validateCandidate(candidate);
  showFieldErrors(errors);
  if (Object.keys(errors).length > 0) {
    const firstField = ["name", "email", "institution", "course"].find(function (f) { return errors[f]; });
    $("input-" + firstField).focus();
    return; // do not start
  }
  if (!Array.isArray(QUESTION_BANK) || QUESTION_BANK.length < EXAM_CONFIG.questionsPerExam) {
    showMessage("The question bank is missing or too small. Please check questions.js.");
    return;
  }

  const startedAt = Date.now(); // the timer starts NOW, not earlier
  const durationSeconds = Math.round(EXAM_CONFIG.durationMinutes * 60);
  const questions = buildRandomExam();

  activeAttempt = {
    attemptId: "ATT-" + datePart(startedAt) + "-" + randomCode(6),
    candidate: candidate,
    startedAt: startedAt,
    durationSeconds: durationSeconds,
    deadline: startedAt + durationSeconds * 1000, // saved so refresh cannot restart the clock
    questions: questions,
    answers: questions.map(function () { return null; }), // null = unanswered
    currentIndex: 0
  };
  writeStorage(ACTIVE_KEY, activeAttempt);

  $("registration-form").reset();
  showFieldErrors({});
  currentIndex = 0;
  openExamView();
}

/* =========================================================
   8. EXAM PAGE: QUESTIONS, ANSWERS, NAVIGATION
   ========================================================= */
function openExamView() {
  $("exam-candidate").textContent = activeAttempt.candidate.name;
  $("exam-attempt-id").textContent = activeAttempt.attemptId;
  buildNavigator();
  renderQuestion();
  showView("exam");
  startTimer();
}

function renderQuestion() {
  const question = activeAttempt.questions[currentIndex];
  const total = activeAttempt.questions.length;

  $("question-counter").textContent = "Question " + (currentIndex + 1) + " of " + total;
  $("question-topic").textContent = question.topic;
  $("question-text").textContent = question.text;

  const list = $("option-list");
  list.innerHTML = "";
  question.options.forEach(function (optionText, optionIndex) {
    const label = makeElement("label", null, "option-label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "answer";            // same name = only one can be selected
    input.value = optionIndex;
    input.checked = activeAttempt.answers[currentIndex] === optionIndex;
    input.addEventListener("change", function () { saveAnswer(optionIndex); });
    label.appendChild(input);
    label.appendChild(makeElement("span", optionText, "option-text"));
    list.appendChild(label);
  });

  highlightSelectedOption();
  $("btn-prev").disabled = currentIndex === 0;
  $("btn-next").disabled = currentIndex === total - 1;
  updateNavigator();
}

function highlightSelectedOption() {
  document.querySelectorAll(".option-label").forEach(function (label) {
    const input = label.querySelector("input");
    label.classList.toggle("selected", input.checked);
  });
}

function saveAnswer(optionIndex) {
  // Answers are locked once the exam is being submitted
  if (!activeAttempt || isSubmitting) return;
  activeAttempt.answers[currentIndex] = optionIndex;
  writeStorage(ACTIVE_KEY, activeAttempt);
  highlightSelectedOption();
  updateNavigator();
}

function clearAnswer() {
  if (!activeAttempt || isSubmitting) return;
  activeAttempt.answers[currentIndex] = null;
  writeStorage(ACTIVE_KEY, activeAttempt);
  document.querySelectorAll("#option-list input").forEach(function (input) { input.checked = false; });
  highlightSelectedOption();
  updateNavigator();
}

function goToQuestion(index) {
  if (!activeAttempt || index < 0 || index >= activeAttempt.questions.length) return;
  currentIndex = index;
  activeAttempt.currentIndex = index;
  writeStorage(ACTIVE_KEY, activeAttempt);
  renderQuestion();
}

function buildNavigator() {
  const grid = $("question-nav");
  grid.innerHTML = "";
  activeAttempt.questions.forEach(function (question, index) {
    const button = makeElement("button", String(index + 1), "nav-item");
    button.type = "button";
    button.addEventListener("click", function () { goToQuestion(index); });
    grid.appendChild(button);
  });
}

function updateNavigator() {
  let answeredCount = 0;
  document.querySelectorAll(".nav-item").forEach(function (button, index) {
    const isAnswered = activeAttempt.answers[index] !== null;
    const isCurrent = index === currentIndex;
    if (isAnswered) answeredCount++;
    button.classList.toggle("answered", isAnswered);
    button.classList.toggle("current", isCurrent);
    button.setAttribute("aria-label", "Question " + (index + 1) + (isAnswered ? ", answered" : ", not answered") + (isCurrent ? ", current question" : ""));
  });
  $("answered-count").textContent = answeredCount + " of " + activeAttempt.questions.length + " answered";
}

function countUnanswered() {
  return activeAttempt.answers.filter(function (a) { return a === null; }).length;
}

/* =========================================================
   9. TIMER (deadline based)
   ========================================================= */
// We never "count down" a number. Every tick we compare the clock with
// the saved deadline, so refreshing the page cannot give extra time.
function startTimer() {
  stopTimer();
  updateTimerDisplay();
  timerId = setInterval(updateTimerDisplay, 250);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function updateTimerDisplay() {
  if (!activeAttempt) return;
  const remainingMs = activeAttempt.deadline - Date.now();
  if (remainingMs <= 0) {
    $("timer-display").textContent = "00:00";
    submitExam(true); // time is up: automatic submission
    return;
  }
  const totalSeconds = Math.ceil(remainingMs / 1000);
  $("timer-display").textContent = pad(Math.floor(totalSeconds / 60)) + ":" + pad(totalSeconds % 60);
  const box = $("timer-box");
  box.classList.toggle("warning", totalSeconds <= 300 && totalSeconds > 60); // last 5 minutes
  box.classList.toggle("danger", totalSeconds <= 60);                         // last minute
}

/* =========================================================
   10. SUBMISSION
   ========================================================= */
function handleManualSubmit() {
  if (!activeAttempt || isSubmitting) return;
  const unanswered = countUnanswered();
  const message = unanswered > 0
    ? "You have " + unanswered + " unanswered question(s). Submit the examination now? You cannot change your answers afterwards."
    : "Submit the examination now? You cannot change your answers afterwards.";
  if (window.confirm(message)) submitExam(false);
}

async function buildRecord(attempt, isAutomatic) {
  // If the page was closed past the deadline, the submission time is capped at the deadline.
  const submittedAt = Math.min(Date.now(), attempt.deadline);
  const result = calculateResult(attempt.questions.map(function (q, i) {
    return { selected: attempt.answers[i], correctIndex: q.correctIndex };
  }));
  const record = {
    attemptId: attempt.attemptId,
    name: attempt.candidate.name,
    email: attempt.candidate.email,
    institution: attempt.candidate.institution,
    course: attempt.candidate.course,
    examName: EXAM_CONFIG.examName,
    startedAt: attempt.startedAt,
    submittedAt: submittedAt,
    timeTakenSeconds: Math.max(0, Math.round((submittedAt - attempt.startedAt) / 1000)),
    autoSubmitted: isAutomatic,
    total: result.total,
    correct: result.correct,
    incorrect: result.incorrect,
    unanswered: result.unanswered,
    totalMarks: result.total,        // 1 mark per question
    obtainedMarks: result.correct,
    percentage: result.percentage,
    passed: result.passed,
    // A Certificate ID is created ONLY when the candidate passed
    certificateId: result.passed ? "CERT-" + new Date(submittedAt).getFullYear() + "-" + randomCode(8) : null,
    review: attempt.questions.map(function (q, i) {
      return {
        number: i + 1, id: q.id, text: q.text, options: q.options,
        selected: attempt.answers[i], correctIndex: q.correctIndex,
        explanation: q.explanation, notes: q.notes
      };
    }),
    synced: false
  };
  record.checksum = await sha256(checksumText(record));
  return record;
}

async function submitExam(isAutomatic) {
  // Guard: the exam can be submitted only once
  if (!activeAttempt || isSubmitting) return;
  isSubmitting = true;
  stopTimer();

  try {
    const record = await buildRecord(activeAttempt, isAutomatic);
    saveRecordLocally(record);
    localStorage.removeItem(ACTIVE_KEY);
    activeAttempt = null;
    await showResultPage(record, isAutomatic);
    isSubmitting = false;
    syncPendingRecords(); // database upload runs in the background
  } catch (error) {
    console.error("Submission failed:", error);
    isSubmitting = false;
    showMessage("Submission failed. Please click Submit Examination again.");
    if (activeAttempt && activeAttempt.deadline > Date.now()) startTimer();
  }
}

/* =========================================================
   11. RESULT PAGE
   ========================================================= */
function buildExplanation(item) {
  const correctText = item.options[item.correctIndex];
  if (item.selected === null || item.selected === undefined) {
    return "No answer was selected. The correct answer is \"" + correctText + "\". " + item.explanation;
  }
  if (item.selected === item.correctIndex) return item.explanation;
  return "Your answer \"" + item.options[item.selected] + "\" is incorrect. " + (item.notes || "") +
    " The correct answer is \"" + correctText + "\": " + item.explanation;
}

function buildAnalysisTable(review) {
  const body = $("analysis-body");
  body.innerHTML = "";
  review.forEach(function (item) {
    const unanswered = item.selected === null || item.selected === undefined;
    const isCorrect = !unanswered && item.selected === item.correctIndex;
    const row = document.createElement("tr");
    row.appendChild(makeElement("td", String(item.number)));
    row.appendChild(makeElement("td", item.text));
    row.appendChild(makeElement("td", unanswered ? "No answer selected" : item.options[item.selected]));
    row.appendChild(makeElement("td", item.options[item.correctIndex]));
    if (isCorrect) row.appendChild(makeElement("td", "✔ Correct", "status-correct"));
    else if (unanswered) row.appendChild(makeElement("td", "— Unanswered", "status-unanswered"));
    else row.appendChild(makeElement("td", "✘ Incorrect", "status-incorrect"));
    row.appendChild(makeElement("td", buildExplanation(item)));
    body.appendChild(row);
  });
}

function updateRecordStatus() {
  const statusLine = $("record-status");
  const record = getStoredRecord(viewedAttemptId);
  if (!record) statusLine.textContent = "Warning: this record could not be saved in this browser.";
  else if (!Backend.enabled) statusLine.textContent = "Saved in this browser only (local demonstration mode).";
  else if (record.synced) statusLine.textContent = "Saved in this browser and in the connected database.";
  else statusLine.textContent = "Saved in this browser. Database sync is pending and will be retried.";
}

async function showResultPage(record, wasAutomatic) {
  viewedAttemptId = record.attemptId;
  const trusted = await checkRecordIntegrity(record);

  const banner = $("result-banner");
  banner.className = "result-banner " + (record.passed ? "pass" : "fail");
  banner.textContent = (record.passed ? "PASS" : "FAIL") + " - " + record.percentage + "%";

  const note = $("result-note");
  note.hidden = !wasAutomatic;
  note.textContent = wasAutomatic ? "Time expired, so your examination was submitted automatically." : "";

  const stats = [
    ["Candidate", record.name], ["Attempt ID", record.attemptId],
    ["Examination date", formatDate(record.startedAt)], ["Start time", formatTime(record.startedAt)],
    ["Submission time", formatTime(record.submittedAt)], ["Time taken", formatDuration(record.timeTakenSeconds)],
    ["Total questions", record.total], ["Correct answers", record.correct],
    ["Incorrect answers", record.incorrect], ["Unanswered", record.unanswered],
    ["Total marks", record.totalMarks], ["Obtained marks", record.obtainedMarks],
    ["Percentage", record.percentage + "%"], ["Status", record.passed ? "PASS" : "FAIL"]
  ];
  const grid = $("result-stats");
  grid.innerHTML = "";
  stats.forEach(function (pair) {
    const card = makeElement("div", null, "stat");
    card.appendChild(makeElement("span", pair[0], "stat-label"));
    card.appendChild(makeElement("span", String(pair[1]), "stat-value"));
    grid.appendChild(card);
  });

  // Certificate area: a download button is created ONLY when it is allowed
  const area = $("certificate-area");
  area.innerHTML = "";
  if (!trusted) {
    area.appendChild(makeElement("p", "This result could not be verified (its saved data does not match its security checksum), so no certificate can be issued.", "notice warn"));
  } else if (record.passed) {
    area.appendChild(makeElement("p", "Congratulations! You scored " + EXAM_CONFIG.passPercent + "% or more. Your certificate is ready.", "notice ok"));
    const button = makeElement("button", "View and Download Certificate", "btn primary");
    button.type = "button";
    button.addEventListener("click", openCertificatePage);
    area.appendChild(button);
  } else {
    area.appendChild(makeElement("p", "A certificate cannot be issued. A minimum score of " + EXAM_CONFIG.passPercent + "% is required to pass.", "notice warn"));
  }

  buildAnalysisTable(record.review);
  updateRecordStatus();
  showView("result");
}

/* =========================================================
   12. CERTIFICATE (preview and PDF)
   ========================================================= */
async function openCertificatePage() {
  // Always re-read the record from storage and re-check it. The screen is never trusted.
  const record = getStoredRecord(viewedAttemptId);
  if (!(await isCertificateAllowed(record))) {
    showMessage("A certificate cannot be issued for this result.");
    return;
  }
  $("cert-org").textContent = EXAM_CONFIG.organisation;
  $("cert-name").textContent = record.name;
  $("cert-detail").textContent = record.course + ", " + record.institution;
  $("cert-exam").textContent = record.examName;
  $("cert-score").textContent = "Score: " + record.correct + " / " + record.total + "  |  Percentage: " + record.percentage + "%  |  Status: PASS";
  $("cert-date").textContent = "Examination date: " + formatDate(record.startedAt) + "  |  Completion time: " + formatDuration(record.timeTakenSeconds);
  $("cert-id").textContent = "Certificate ID: " + record.certificateId;
  $("cert-signer").textContent = EXAM_CONFIG.organisation;
  showView("certificate");
}

function drawCertificate(doc, record) {
  const W = 297, H = 210;                       // A4 landscape in millimetres
  const navy = [20, 48, 95], blue = [29, 78, 216], grey = [80, 80, 80];

  // Double border
  doc.setDrawColor(navy[0], navy[1], navy[2]); doc.setLineWidth(2);   doc.rect(8, 8, W - 16, H - 16);
  doc.setDrawColor(blue[0], blue[1], blue[2]); doc.setLineWidth(0.5); doc.rect(13, 13, W - 26, H - 26);

  // Organisation and title (artistic font only for the title and name)
  doc.setTextColor(grey[0], grey[1], grey[2]); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
  doc.text(EXAM_CONFIG.organisation.toUpperCase(), W / 2, 30, { align: "center" });
  doc.setTextColor(navy[0], navy[1], navy[2]); doc.setFont("times", "bolditalic"); doc.setFontSize(38);
  doc.text("Certificate of Achievement", W / 2, 52, { align: "center" });

  doc.setTextColor(grey[0], grey[1], grey[2]); doc.setFont("helvetica", "normal"); doc.setFontSize(13);
  doc.text("This is to certify that", W / 2, 68, { align: "center" });

  // Candidate name (font shrinks if the name is very long)
  let nameSize = 32;
  doc.setFont("times", "bolditalic"); doc.setFontSize(nameSize); doc.setTextColor(blue[0], blue[1], blue[2]);
  while (doc.getTextWidth(record.name) > 230 && nameSize > 14) { nameSize -= 2; doc.setFontSize(nameSize); }
  doc.text(record.name, W / 2, 84, { align: "center" });
  doc.setDrawColor(navy[0], navy[1], navy[2]); doc.setLineWidth(0.4); doc.line(W / 2 - 90, 88, W / 2 + 90, 88);

  // Institution, course, examination
  doc.setFont("helvetica", "normal"); doc.setFontSize(12); doc.setTextColor(grey[0], grey[1], grey[2]);
  doc.text(doc.splitTextToSize(record.course + ", " + record.institution, 230), W / 2, 97, { align: "center" });
  doc.text("has successfully passed the", W / 2, 108, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.setTextColor(navy[0], navy[1], navy[2]);
  doc.text(doc.splitTextToSize(record.examName, 230), W / 2, 118, { align: "center" });

  // Result details (real data from the saved record)
  doc.setFontSize(13);
  doc.text("Score: " + record.correct + " / " + record.total + "   |   Percentage: " + record.percentage + "%   |   Status: PASS", W / 2, 133, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(11); doc.setTextColor(grey[0], grey[1], grey[2]);
  doc.text("Examination date: " + formatDate(record.startedAt) + "   |   Completion time: " + formatDuration(record.timeTakenSeconds), W / 2, 143, { align: "center" });

  // Footer: IDs and signature placeholder
  doc.setFontSize(10);
  doc.text("Certificate ID: " + record.certificateId, 25, 175);
  doc.text("Attempt ID: " + record.attemptId, 25, 181);
  doc.setDrawColor(grey[0], grey[1], grey[2]); doc.setLineWidth(0.3); doc.line(205, 172, 270, 172);
  doc.text("Authorized Signature", 237.5, 178, { align: "center" });
  doc.text(EXAM_CONFIG.organisation, 237.5, 184, { align: "center" });
}

async function downloadCertificatePdf() {
  const record = getStoredRecord(viewedAttemptId);
  if (!(await isCertificateAllowed(record))) {
    showMessage("A certificate cannot be issued for this result.");
    return;
  }
  if (!window.jspdf) {
    showMessage("The PDF library could not be loaded. Check your internet connection and reload the page.");
    return;
  }
  try {
    const doc = new window.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    drawCertificate(doc, record);
    doc.save("Certificate-" + record.certificateId + ".pdf");
  } catch (error) {
    console.error("PDF error:", error);
    showMessage("The PDF could not be created. Please try again.");
  }
}

/* =========================================================
   13. EXAMINATION RECORDS
   ========================================================= */
function renderRecords() {
  $("records-notice").textContent = Backend.enabled
    ? "These are the records saved in THIS browser. The full list for all candidates is in your Supabase database, visible only to the administrator."
    : "Local demonstration mode: these records exist only in this browser on this device. They are not shared with other people or devices.";

  const records = getRecords().slice().sort(function (a, b) { return b.submittedAt - a.submittedAt; });
  const body = $("records-body");
  body.innerHTML = "";
  $("records-empty").hidden = records.length > 0;

  records.forEach(function (record) {
    const row = document.createElement("tr");
    const cells = [
      record.attemptId, record.name, record.email, record.institution,
      formatDate(record.startedAt), formatTime(record.startedAt), formatTime(record.submittedAt),
      formatDuration(record.timeTakenSeconds), record.correct + " / " + record.total,
      record.percentage + "%", record.passed ? "PASS" : "FAIL", record.certificateId || "Not issued"
    ];
    cells.forEach(function (value, index) {
      const className = index === 10 ? (record.passed ? "status-correct" : "status-incorrect") : "";
      row.appendChild(makeElement("td", String(value), className));
    });
    const actionCell = document.createElement("td");
    const viewButton = makeElement("button", "View", "btn secondary");
    viewButton.type = "button";
    viewButton.addEventListener("click", function () { showResultPage(record, false); });
    actionCell.appendChild(viewButton);
    row.appendChild(actionCell);
    body.appendChild(row);
  });
}

function clearAllRecords() {
  if (window.confirm("Delete ALL examination records stored in this browser? This cannot be undone.")) {
    localStorage.removeItem(RECORDS_KEY);
    renderRecords();
  }
}

/* =========================================================
   14. CERTIFICATE VERIFICATION
   ========================================================= */
function resetVerifyPage() {
  $("verify-input").value = "";
  $("verify-error").textContent = "";
  $("verify-result").innerHTML = "";
  $("verify-notice").textContent = Backend.enabled
    ? "Certificates are checked against the connected database."
    : "Local demonstration mode: only certificates created in THIS browser can be found. This is not secure public verification.";
}

async function handleVerify(event) {
  event.preventDefault();
  const certificateId = $("verify-input").value.trim().toUpperCase();
  const output = $("verify-result");
  output.innerHTML = "";
  $("verify-error").textContent = "";

  if (!CERT_PATTERN.test(certificateId)) {
    $("verify-error").textContent = "Enter an ID in this format: CERT-2026-ABCD1234.";
    return;
  }

  let details = null;
  let source = "";
  try {
    if (Backend.enabled) {
      const rows = await Backend.verifyCertificate(certificateId);
      if (rows.length > 0) {
        details = { name: rows[0].candidate_name, institution: rows[0].institution, exam: rows[0].exam_name,
          percentage: rows[0].percentage, date: formatDate(new Date(rows[0].submitted_at).getTime()) };
      }
      source = "Checked in the connected database.";
    } else {
      const record = getRecords().find(function (r) { return r.certificateId === certificateId; });
      if (record && (await checkRecordIntegrity(record))) {
        details = { name: record.name, institution: record.institution, exam: record.examName,
          percentage: record.percentage, date: formatDate(record.submittedAt) };
      }
      source = "Checked in this browser's local records only (not a secure public check).";
    }
  } catch (error) {
    console.error("Verification error:", error);
    output.appendChild(makeElement("p", "Verification failed because the database could not be reached. Please try again later.", "notice warn"));
    return;
  }

  if (!details) {
    output.appendChild(makeElement("p", "No valid certificate was found with that ID.", "notice warn"));
  } else {
    output.appendChild(makeElement("p", "Valid certificate", "notice ok"));
    output.appendChild(makeElement("p", "Candidate: " + details.name));
    output.appendChild(makeElement("p", "Institution: " + details.institution));
    output.appendChild(makeElement("p", "Examination: " + details.exam));
    output.appendChild(makeElement("p", "Percentage: " + details.percentage + "%"));
    output.appendChild(makeElement("p", "Date: " + details.date));
  }
  output.appendChild(makeElement("p", source, "small muted"));
}

/* =========================================================
   15. START-UP: RESUME AFTER REFRESH AND CONNECT BUTTONS
   ========================================================= */
function isValidAttempt(saved) {
  return saved && typeof saved === "object" && saved.candidate &&
    Array.isArray(saved.questions) && saved.questions.length > 0 &&
    Array.isArray(saved.answers) && saved.answers.length === saved.questions.length &&
    Number.isFinite(saved.startedAt) && Number.isFinite(saved.deadline);
}

function fillRules() {
  const rules = [
    "The examination has " + EXAM_CONFIG.questionsPerExam + " questions picked at random from the question bank.",
    "You have " + EXAM_CONFIG.durationMinutes + " minutes. The exam is submitted automatically when the time ends.",
    "You can move between questions and change answers until you submit.",
    "Correct answers and explanations appear only after you submit.",
    "Pass mark: " + EXAM_CONFIG.passPercent + "%. A certificate is issued only for " + EXAM_CONFIG.passPercent + "% or more."
  ];
  const list = $("exam-rules");
  list.innerHTML = "";
  rules.forEach(function (text) { list.appendChild(makeElement("li", text)); });
}

function handleNavClick(event) {
  const target = event.currentTarget.dataset.view;
  if (activeAttempt && !isSubmitting) {
    showMessage("An examination is in progress. Please submit it before leaving this page.");
    return;
  }
  if (target === "records") renderRecords();
  if (target === "verify") resetVerifyPage();
  showView(target);
}

function init() {
  if (typeof EXAM_CONFIG === "undefined" || typeof QUESTION_BANK === "undefined") {
    document.body.textContent = "Setup error: config.js or questions.js did not load. Check the file names.";
    return;
  }

  $("mode-badge").textContent = Backend.enabled ? "Cloud database connected" : "Local demonstration mode";
  fillRules();

  $("registration-form").addEventListener("submit", handleStart);
  $("btn-prev").addEventListener("click", function () { goToQuestion(currentIndex - 1); });
  $("btn-next").addEventListener("click", function () { goToQuestion(currentIndex + 1); });
  $("btn-clear").addEventListener("click", clearAnswer);
  $("btn-submit").addEventListener("click", handleManualSubmit);
  $("btn-new-attempt").addEventListener("click", function () { showView("register"); });
  $("btn-go-records").addEventListener("click", function () { renderRecords(); showView("records"); });
  $("btn-download-pdf").addEventListener("click", downloadCertificatePdf);
  $("btn-back-result").addEventListener("click", function () { showView("result"); });
  $("btn-clear-records").addEventListener("click", clearAllRecords);
  $("verify-form").addEventListener("submit", handleVerify);
  document.querySelectorAll(".nav-button").forEach(function (button) {
    button.addEventListener("click", handleNavClick);
  });

  // Was an exam running when the page was closed or refreshed?
  const saved = readStorage(ACTIVE_KEY, null);
  if (isValidAttempt(saved)) {
    activeAttempt = saved;
    if (Date.now() >= saved.deadline) {
      showMessage("Time expired while you were away. Your answers were submitted automatically.");
      submitExam(true);
    } else {
      currentIndex = Math.min(Math.max(saved.currentIndex || 0, 0), saved.questions.length - 1);
      openExamView(); // timer is recalculated from the saved deadline
      showMessage("Examination resumed. Your time was recalculated from the saved deadline.");
    }
  } else {
    if (saved) localStorage.removeItem(ACTIVE_KEY); // damaged data
    showView("register");
  }

  syncPendingRecords();
}

init();
