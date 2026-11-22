"use strict";

/*
 * Mishnah Mastery — Flashcards + multiple-choice quiz
 * Static app: loads Q&A set JSON and MC quiz JSON from ../data/,
 * no build step, no backend. Flashcard progress (known / still learning,
 * per card) and best quiz scores live in localStorage only, under
 * separate keys.
 */

var MASECHTOS = [
  { id: "brachos", display: "Berachos", perekCount: 9, totals: [28, 38, 34, 36, 34, 54, 34, 48, 45] },
  { id: "avos", display: "Avos", perekCount: 6, totals: [83, 84, 102, 111, 113, 59] }
];

var STORAGE_KEY = "mishnayos-study-progress-v1";
var SELECTION_KEY = "mishnayos-study-selection-v1";
var QUIZ_KEY = "mishnayos-study-quiz-v1";

/* ---------- progress storage ---------- */

function loadProgress() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    var parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === "object") ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch (e) {
    /* storage unavailable (private mode etc.) — app still works in-session */
  }
}

/* ---------- quiz best-score storage (separate key; flashcard progress untouched) ---------- */

function loadQuizBests() {
  try {
    var raw = localStorage.getItem(QUIZ_KEY);
    var parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === "object") ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveQuizBests(bests) {
  try {
    localStorage.setItem(QUIZ_KEY, JSON.stringify(bests));
  } catch (e) {
    /* storage unavailable — best scores simply won't persist */
  }
}

/* ---------- quiz answer-mode setting ("standard" one-try, or
   "second" for a second chance) — its own key; existing stored
   progress and best scores are untouched ---------- */

var QUIZ_SETTINGS_KEY = "mishnayos-study-quiz-settings-v1";

function loadQuizSettings() {
  try {
    var raw = localStorage.getItem(QUIZ_SETTINGS_KEY);
    var parsed = raw ? JSON.parse(raw) : {};
    if (parsed && (parsed.mode === "second" || parsed.mode === "standard")) {
      return { mode: parsed.mode };
    }
  } catch (e) { /* fall through to the default */ }
  return { mode: "standard" };
}

function saveQuizSettings(settings) {
  try {
    localStorage.setItem(QUIZ_SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    /* storage unavailable — the setting simply won't persist */
  }
}

function cardId(masechtaId, perek, mishnah, indexInMishnah) {
  return masechtaId + "-" + perek + "-" + mishnah + "-" + indexInMishnah;
}

function knownCountFor(progress, masechtaId, perek) {
  var prefix = masechtaId + "-" + perek + "-";
  var n = 0;
  for (var key in progress) {
    if (Object.prototype.hasOwnProperty.call(progress, key) &&
        key.indexOf(prefix) === 0 && progress[key] === "known") {
      n++;
    }
  }
  return n;
}

/* ---------- state ---------- */

var state = {
  masechta: MASECHTOS[0],
  perek: null,        // number, when studying
  allCards: [],        // flattened cards for the loaded perek
  deck: [],            // allCards, or the still-learning subset when filtered
  index: 0,
  flipped: false,
  learningOnly: false,
  progress: loadProgress(),
  quizBests: loadQuizBests()
};

/* quiz run state */
var quiz = {
  all: [],             // every question in the perek, data order
  run: [],             // questions in the current run
  index: 0,
  orders: [],          // per-question shuffled option order (fixed for the run,
                       // so the display is stable when navigating back and forth)
  answers: [],         // per-question { pos, outcome, firstWrongPos } once finally
                       // answered, else null. outcome is "right" (first try),
                       // "second" (right on the second try) or "wrong"; an
                       // answer is locked once given — viewing it again
                       // never changes it
  attempts: [],        // per-question first wrong pick in second-chance mode
                       // while the question is still unanswered, else null
  missed: [],          // question objects missed in the current run
  review: false,       // true when this run is a missed-questions review
  secondChance: false  // answer mode captured when the run begins
};

function quizCounts() {
  var right = 0, second = 0, wrong = 0;
  quiz.answers.forEach(function (a) {
    if (a) {
      if (a.outcome === "right") right++;
      else if (a.outcome === "second") second++;
      else wrong++;
    }
  });
  return { right: right, second: second, wrong: wrong, answered: right + second + wrong };
}

/* ---------- dom ---------- */

function el(id) { return document.getElementById(id); }

var pickerView = el("picker-view");
var modeView = el("mode-view");
var studyView = el("study-view");
var quizView = el("quiz-view");
var masechtaPicker = el("masechta-picker");
var perekPicker = el("perek-picker");
var pickerStatus = el("picker-status");
var studyTitle = el("study-title");
var progressText = el("progress-text");
var deckPosition = el("deck-position");
var learningOnlyBox = el("learning-only");
var cardEl = el("card");
var cardRef = el("card-ref");
var cardTag = el("card-tag");
var cardState = el("card-state");
var cardBody = el("card-body");
var cardHint = el("card-hint");
var emptyMsg = el("empty-msg");
var prevBtn = el("prev-btn");
var nextBtn = el("next-btn");
var flipBtn = el("flip-btn");
var markControls = el("mark-controls");

/* ---------- picker ---------- */

function renderMasechtaPicker() {
  masechtaPicker.innerHTML = "";
  MASECHTOS.forEach(function (m) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "masechta-btn";
    btn.textContent = m.display;
    btn.setAttribute("aria-pressed", m.id === state.masechta.id ? "true" : "false");
    btn.addEventListener("click", function () {
      state.masechta = m;
      renderMasechtaPicker();
      renderPerekPicker();
    });
    masechtaPicker.appendChild(btn);
  });
}

function renderPerekPicker() {
  perekPicker.innerHTML = "";
  var m = state.masechta;
  for (var p = 1; p <= m.perekCount; p++) {
    (function (perek) {
      var total = m.totals[perek - 1];
      var known = knownCountFor(state.progress, m.id, perek);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "perek-btn";

      var name = document.createElement("span");
      name.className = "perek-name";
      name.textContent = m.display + " — Perek " + perek;

      var prog = document.createElement("span");
      prog.className = "perek-progress";
      prog.textContent = known + " / " + total + " known";

      var stats = document.createElement("span");
      stats.className = "perek-stats";
      stats.appendChild(prog);

      var best = state.quizBests[m.id + "-" + perek];
      if (best && best.total) {
        var quizLine = document.createElement("span");
        quizLine.className = "perek-quiz";
        quizLine.textContent = "Best quiz: " + best.correct + " / " + best.total +
          " (" + Math.round((best.correct / best.total) * 100) + "%)";
        stats.appendChild(quizLine);
      }

      btn.appendChild(name);
      btn.appendChild(stats);
      btn.addEventListener("click", function () { showModeChoice(perek); });
      perekPicker.appendChild(btn);
    })(p);
  }
}

/* ---------- mode choice ---------- */

function showPicker() {
  hideSwitchPanels();
  studyView.hidden = true;
  quizView.hidden = true;
  modeView.hidden = true;
  pickerView.hidden = false;
  renderPerekPicker();
  window.scrollTo(0, 0);
}

function showModeChoice(perek) {
  state.perek = perek;
  var m = state.masechta;
  var total = m.totals[perek - 1];
  el("mode-title").textContent = m.display + " — Perek " + perek;
  el("mode-flashcards-note").textContent =
    knownCountFor(state.progress, m.id, perek) + " / " + total + " known";
  var best = state.quizBests[m.id + "-" + perek];
  el("mode-quiz-note").textContent =
    ((best && best.total) ? best.correct : 0) + " / " + total + " best score";
  el("mode-quiz-reset-btn").hidden = !(best && best.total);
  el("mode-status").textContent = "";
  renderQuizModeSetting();
  hideSwitchPanels();
  pickerView.hidden = true;
  studyView.hidden = true;
  quizView.hidden = true;
  modeView.hidden = false;
  window.scrollTo(0, 0);
}

function renderQuizModeSetting() {
  var mode = loadQuizSettings().mode;
  el("quiz-mode-standard").setAttribute("aria-pressed", mode === "standard" ? "true" : "false");
  el("quiz-mode-second").setAttribute("aria-pressed", mode === "second" ? "true" : "false");
}

/* ---------- in-mode perek switcher ----------
   Tapping the current perek title (in the study view or the quiz view)
   opens a list of this masechta's perakim; choosing one loads it in the
   SAME mode, so the user never has to back out to the picker mid-study. */

function hideSwitchPanels() {
  el("study-switch").hidden = true;
  el("quiz-switch").hidden = true;
  el("study-title").setAttribute("aria-expanded", "false");
  el("quiz-title").setAttribute("aria-expanded", "false");
}

function buildSwitchPanel(panel, onPick) {
  panel.innerHTML = "";
  var m = state.masechta;
  for (var p = 1; p <= m.perekCount; p++) {
    (function (perek) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "switch-btn" + (perek === state.perek ? " is-current" : "");
      btn.textContent = "Perek " + perek;
      btn.addEventListener("click", function () {
        panel.hidden = true;
        onPick(perek);
      });
      panel.appendChild(btn);
    })(p);
  }
}

function toggleSwitchPanel(panel, titleBtn, onPick) {
  if (panel.hidden) {
    buildSwitchPanel(panel, onPick);
    panel.hidden = false;
    titleBtn.setAttribute("aria-expanded", "true");
  } else {
    panel.hidden = true;
    titleBtn.setAttribute("aria-expanded", "false");
  }
}

/* ---------- data loading ---------- */

function dataUrl(masechtaId, perek) {
  var nn = (perek < 10 ? "0" : "") + perek;
  return "../data/" + masechtaId + "-perek-" + nn + ".json";
}

function flattenSet(setJson) {
  var cards = [];
  var mishnahKeys = Object.keys(setJson.mishnayos || {}).sort(function (a, b) {
    return Number(a) - Number(b);
  });
  mishnahKeys.forEach(function (mishnah) {
    var list = setJson.mishnayos[mishnah] || [];
    list.forEach(function (item, i) {
      cards.push({
        id: cardId(state.masechta.id, setJson.perek, mishnah, i),
        mishnah: mishnah,
        tag: item.tag,
        q: item.q,
        a: item.a
      });
    });
  });
  return cards;
}

function openPerek(perek) {
  var m = state.masechta;
  pickerStatus.textContent = "Loading " + m.display + " Perek " + perek + "…";
  fetch(dataUrl(m.id, perek))
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (setJson) {
      pickerStatus.textContent = "";
      state.perek = perek;
      state.allCards = flattenSet(setJson);
      state.learningOnly = false;
      learningOnlyBox.checked = false;
      applyFilter();
      state.index = 0;
      state.flipped = false;
      try {
        localStorage.setItem(SELECTION_KEY, JSON.stringify({ masechta: m.id, perek: perek }));
      } catch (e) { /* ignore */ }
      hideSwitchPanels();
      pickerView.hidden = true;
      modeView.hidden = true;
      studyView.hidden = false;
      studyTitle.textContent = m.display + " — Perek " + perek + " ▾";
      renderCard();
      window.scrollTo(0, 0);
    })
    .catch(function () {
      pickerStatus.textContent =
        "Could not load the questions for " + m.display + " Perek " + perek +
        ". If you opened this file directly, try opening it through the hosted page instead.";
    });
}

/* ---------- study view ---------- */

function applyFilter() {
  if (state.learningOnly) {
    state.deck = state.allCards.filter(function (c) {
      return state.progress[c.id] === "learning";
    });
  } else {
    state.deck = state.allCards.slice();
  }
  if (state.index >= state.deck.length) state.index = Math.max(0, state.deck.length - 1);
}

function currentCard() {
  return state.deck.length ? state.deck[state.index] : null;
}

function renderProgress() {
  var total = state.allCards.length;
  var known = 0, learning = 0;
  state.allCards.forEach(function (c) {
    if (state.progress[c.id] === "known") known++;
    else if (state.progress[c.id] === "learning") learning++;
  });
  progressText.textContent = known + " known · " + learning + " still learning · " +
    (total - known - learning) + " not marked";
  el("progress-known").style.width = total ? Math.round((known / total) * 100) + "%" : "0%";
  el("progress-learning").style.width = total ? Math.round((learning / total) * 100) + "%" : "0%";
  deckPosition.textContent = state.deck.length
    ? "Card " + (state.index + 1) + " of " + state.deck.length
    : "";
}

function renderCard() {
  renderProgress();
  /* end-of-set action: jump straight to the next perek, same mode */
  el("next-perek-btn").hidden = state.perek >= state.masechta.perekCount;
  var card = currentCard();

  if (!card) {
    cardEl.hidden = true;
    emptyMsg.hidden = false;
    emptyMsg.textContent = state.learningOnly
      ? "No cards marked “Still learning” in this perek yet. Flip a card and mark it to build your review list."
      : "No cards in this perek.";
    markControls.hidden = true;
    flipBtn.disabled = true;
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    return;
  }

  cardEl.hidden = false;
  emptyMsg.hidden = true;

  cardRef.textContent = state.masechta.display + " " + state.perek + ":" + card.mishnah;
  cardTag.textContent = "[" + card.tag + "]";
  cardTag.className = "chip " + (card.tag === "Bartenura" ? "chip-bartenura" : "chip-mishnah");

  var mark = state.progress[card.id];
  if (mark === "known") {
    cardState.textContent = "Known ✓";
    cardState.className = "card-state is-known";
  } else if (mark === "learning") {
    cardState.textContent = "Still learning";
    cardState.className = "card-state is-learning";
  } else {
    cardState.textContent = "";
    cardState.className = "card-state";
  }

  cardBody.textContent = state.flipped ? card.a : card.q;
  cardBody.className = "card-body" + (state.flipped ? " is-answer" : "");
  cardHint.textContent = state.flipped ? "Tap card to see the question" : "Tap card to see the answer";
  flipBtn.textContent = state.flipped ? "Show Question" : "Show Answer";
  markControls.hidden = !state.flipped;

  prevBtn.disabled = state.index <= 0;
  nextBtn.disabled = state.index >= state.deck.length - 1;
  flipBtn.disabled = false;
}

function flip() {
  if (!currentCard()) return;
  state.flipped = !state.flipped;
  renderCard();
}

function go(delta) {
  var next = state.index + delta;
  if (next < 0 || next >= state.deck.length) return;
  state.index = next;
  state.flipped = false;
  renderCard();
}

function markCard(value) {
  var card = currentCard();
  if (!card) return;
  state.progress[card.id] = value;
  saveProgress(state.progress);
  if (state.learningOnly && value === "known") {
    /* card leaves the filtered deck; stay at the same position if possible */
    applyFilter();
    state.flipped = false;
    renderCard();
    return;
  }
  if (state.index < state.deck.length - 1) {
    state.index++;
    state.flipped = false;
  }
  renderCard();
}

/* ---------- quiz ---------- */

function mcDataUrl(masechtaId, perek) {
  var nn = (perek < 10 ? "0" : "") + perek;
  return "../data/mc-" + masechtaId + "-perek-" + nn + "-mc.json";
}

function shuffled(arr) {
  var a = arr.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

function openQuiz(perek) {
  var m = state.masechta;
  var status = el("mode-status");
  status.textContent = "Loading " + m.display + " Perek " + perek + " quiz…";
  fetch(mcDataUrl(m.id, perek))
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      status.textContent = "";
      state.perek = perek;
      quiz.all = data.questions || [];
      hideSwitchPanels();
      modeView.hidden = true;
      pickerView.hidden = true;
      studyView.hidden = true;
      quizView.hidden = false;
      el("quiz-title").textContent = m.display + " — Perek " + perek + " · Quiz ▾";
      beginQuizRun(quiz.all, false, false);
      window.scrollTo(0, 0);
    })
    .catch(function () {
      status.textContent =
        "Could not load the quiz for " + m.display + " Perek " + perek +
        ". If you opened this file directly, try opening it through the hosted page instead.";
    });
}

function beginQuizRun(questions, review, shuffleQuestions) {
  quiz.run = shuffleQuestions ? shuffled(questions) : questions.slice();
  /* each question's option order is shuffled once, here, so it stays the
     same when the user navigates back to view an earlier question */
  quiz.orders = quiz.run.map(function () { return shuffled([0, 1, 2, 3]); });
  quiz.answers = quiz.run.map(function () { return null; });
  quiz.attempts = quiz.run.map(function () { return null; });
  quiz.index = 0;
  quiz.missed = [];
  quiz.review = review;
  /* the answer mode is captured now, so changing the setting on the
     mode-choice screen mid-run never alters a run already in progress */
  quiz.secondChance = loadQuizSettings().mode === "second";
  el("quiz-results").hidden = true;
  el("quiz-area").hidden = false;
  renderQuizQuestion();
}

function renderQuizScore() {
  var c = quizCounts();
  var total = quiz.run.length;
  var text = c.right + " right · ";
  if (quiz.secondChance) text += c.second + " on a second try · ";
  text += c.wrong + " wrong · " + (total - c.answered) + " to go";
  el("quiz-score-text").textContent = text;
  el("quiz-position").textContent = total
    ? "Question " + (quiz.index + 1) + " of " + total
    : "";
  el("quiz-seg-right").style.width = total ? Math.round((c.right / total) * 100) + "%" : "0%";
  el("quiz-seg-second").style.width = total ? Math.round((c.second / total) * 100) + "%" : "0%";
  el("quiz-seg-wrong").style.width = total ? Math.round((c.wrong / total) * 100) + "%" : "0%";
}

/* the flashcard id of the card this quiz question was built from:
   MC questions map 1:1 onto the Q&A cards (same perek order; the
   question's per-mishnah "n" is the card's 1-based position in its
   mishnah) — verified against every perek's data files */
function quizCardId() {
  var q = quiz.run[quiz.index];
  var mishnah = String(q.mishnah).split(":")[1];
  return cardId(state.masechta.id, state.perek, mishnah, q.n - 1);
}

function renderQuizLearningBtn() {
  var btn = el("quiz-learning-btn");
  var marked = state.progress[quizCardId()] === "learning";
  btn.textContent = marked ? "✓ Still learning" : "Still learning";
  btn.className = "btn btn-learning" + (marked ? " is-marked" : "");
  btn.setAttribute("aria-pressed", marked ? "true" : "false");
}

function renderQuizQuestion() {
  renderQuizScore();
  var q = quiz.run[quiz.index];
  var ans = quiz.answers[quiz.index];
  var pending = quiz.attempts[quiz.index]; /* first wrong pick (second-chance
                                              mode) while still unanswered */

  el("quiz-ref").textContent = state.masechta.display + " " + q.mishnah;
  var tag = el("quiz-tag");
  tag.textContent = "[" + q.tag + "]";
  tag.className = "chip " + (q.tag === "Bartenura" ? "chip-bartenura" : "chip-mishnah");
  el("quiz-question").textContent = q.q;

  /* a visible "Still learning" tag on the question itself, like the one
     on a flashcard — shown however the card was marked (by hand in
     either mode, or automatically after a wrong answer) */
  var qState = el("quiz-state");
  if (state.progress[quizCardId()] === "learning") {
    qState.textContent = "Still learning";
    qState.className = "card-state is-learning";
  } else {
    qState.textContent = "";
    qState.className = "card-state";
  }

  /* the stored "correct" index refers to the unshuffled array; the
     display order for this question is quiz.orders[quiz.index] */
  var order = quiz.orders[quiz.index];
  var correctPos = order.indexOf(q.correct);
  var box = el("quiz-options");
  box.innerHTML = "";
  order.forEach(function (origIdx, pos) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";
    btn.textContent = q.options[origIdx];
    if (ans) {
      /* already answered: locked — show the recorded result, no changes */
      btn.disabled = true;
      if (pos === correctPos) btn.className = "option-btn is-correct";
      else if (pos === ans.pos || pos === ans.firstWrongPos) btn.className = "option-btn is-wrong";
    } else if (pos === pending) {
      /* second-chance mode: the first wrong pick stays visible and
         disabled, and the correct answer is NOT revealed */
      btn.disabled = true;
      btn.className = "option-btn is-wrong";
    } else {
      btn.addEventListener("click", function () { answerQuiz(pos); });
    }
    box.appendChild(btn);
  });

  var fb = el("quiz-feedback");
  if (ans && ans.outcome === "right") {
    fb.textContent = "Correct ✓";
    fb.className = "quiz-feedback is-correct";
  } else if (ans && ans.outcome === "second") {
    fb.textContent = "Correct — on your second try ✓";
    fb.className = "quiz-feedback is-correct";
  } else if (ans) {
    fb.textContent = "Not quite — the correct answer is highlighted.";
    fb.className = "quiz-feedback is-wrong";
  } else if (pending !== null) {
    fb.textContent = "Not correct — try again.";
    fb.className = "quiz-feedback is-wrong";
  } else {
    fb.textContent = "";
    fb.className = "quiz-feedback";
  }

  el("quiz-prev-btn").disabled = quiz.index <= 0;
  var next = el("quiz-next-btn");
  /* Next opens when the question is answered — or when it is flagged
     Still learning while unanswered: a deferred question stays in
     "to go", keeps its flag, and can be answered later via Previous */
  var deferred = !ans && state.progress[quizCardId()] === "learning";
  next.disabled = !(ans || deferred);
  next.textContent = quiz.index >= quiz.run.length - 1 ? "See results" : "Next →";
  renderQuizLearningBtn();
}

function answerQuiz(pos) {
  if (quiz.answers[quiz.index]) return; /* answers are locked once given */
  var q = quiz.run[quiz.index];
  var correctPos = quiz.orders[quiz.index].indexOf(q.correct);
  var firstWrong = quiz.attempts[quiz.index];

  if (pos === correctPos) {
    quiz.answers[quiz.index] = {
      pos: pos,
      outcome: firstWrong !== null ? "second" : "right",
      firstWrongPos: firstWrong
    };
  } else if (quiz.secondChance && firstWrong === null) {
    /* second-chance mode, first wrong pick: no reveal, only the picked
       option is disabled, and the question stays unanswered */
    quiz.attempts[quiz.index] = pos;
  } else {
    quiz.answers[quiz.index] = { pos: pos, outcome: "wrong", firstWrongPos: firstWrong };
    /* a question registered wrong automatically joins the still-learning
       pool — the same shared store the flashcards use. (Correct answers,
       first- or second-try, never change a card's state.) */
    state.progress[quizCardId()] = "learning";
    saveProgress(state.progress);
  }
  renderQuizQuestion();
}

function finishQuiz() {
  el("quiz-area").hidden = true;
  el("quiz-results").hidden = false;
  var c = quizCounts();
  var total = quiz.run.length;
  var pct = total ? Math.round((c.right / total) * 100) : 0;
  quiz.missed = quiz.run.filter(function (q, i) {
    return quiz.answers[i] && quiz.answers[i].outcome === "wrong";
  });
  el("quiz-result-title").textContent =
    "You scored " + c.right + " of " + total + " (" + pct + "%)";

  var detail;
  if (quiz.review) {
    /* a review run covers only the missed subset, so it never touches
       the stored best score for the perek */
    detail = "Review round — your best score for the perek is unchanged.";
  } else {
    var key = state.masechta.id + "-" + state.perek;
    var prev = state.quizBests[key];
    if (!prev || c.right > prev.correct) {
      /* the stored best stays comparable across modes: "correct" is
         always the first-try count; the run's mode and its second-try
         count ride along for the record */
      state.quizBests[key] = {
        correct: c.right,
        total: total,
        mode: quiz.secondChance ? "second" : "standard",
        secondTry: c.second
      };
      saveQuizBests(state.quizBests);
      detail = prev ? "That's a new best score for this perek!" : "Best score saved for this perek.";
    } else {
      detail = "Your best for this perek is " + prev.correct + " of " + prev.total +
        " (" + Math.round((prev.correct / prev.total) * 100) + "%).";
    }
  }
  if (quiz.missed.length === 0) detail += " You didn't miss a single one.";
  if (c.second > 0) {
    detail = "Plus " + c.second + " on a second try. " + detail;
  }
  el("quiz-result-detail").textContent = detail;
  el("quiz-review-btn").hidden = quiz.missed.length === 0;
  el("quiz-next-perek-btn").hidden = state.perek >= state.masechta.perekCount;
  window.scrollTo(0, 0);
}

/* ---------- events ---------- */

cardEl.addEventListener("click", flip);
cardEl.addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" || ev.key === " ") {
    ev.preventDefault();
    flip();
  }
});
flipBtn.addEventListener("click", flip);
prevBtn.addEventListener("click", function () { go(-1); });
nextBtn.addEventListener("click", function () { go(1); });
el("know-btn").addEventListener("click", function () { markCard("known"); });
el("learning-btn").addEventListener("click", function () { markCard("learning"); });

learningOnlyBox.addEventListener("change", function () {
  state.learningOnly = learningOnlyBox.checked;
  state.index = 0;
  state.flipped = false;
  applyFilter();
  renderCard();
});

el("back-btn").addEventListener("click", function () { showModeChoice(state.perek); });

el("mode-back-btn").addEventListener("click", showPicker);
el("mode-flashcards-btn").addEventListener("click", function () { openPerek(state.perek); });
el("mode-quiz-btn").addEventListener("click", function () { openQuiz(state.perek); });
el("mode-quiz-reset-btn").addEventListener("click", function () {
  delete state.quizBests[state.masechta.id + "-" + state.perek];
  saveQuizBests(state.quizBests);
  showModeChoice(state.perek);
});

el("quiz-back-btn").addEventListener("click", function () { showModeChoice(state.perek); });
el("quiz-picker-btn").addEventListener("click", function () { showModeChoice(state.perek); });
el("quiz-prev-btn").addEventListener("click", function () {
  if (quiz.index > 0) {
    quiz.index--;
    renderQuizQuestion();
  }
});
el("quiz-next-btn").addEventListener("click", function () {
  var ans = quiz.answers[quiz.index];
  /* a Still-learning flag on an unanswered question defers it, so Next
     is allowed; an unanswered, unflagged question still blocks */
  var deferred = !ans && state.progress[quizCardId()] === "learning";
  if (!ans && !deferred) return;
  if (quiz.index < quiz.run.length - 1) {
    quiz.index++;
    renderQuizQuestion();
  } else {
    finishQuiz();
  }
});
el("quiz-learning-btn").addEventListener("click", function () {
  /* shares the flashcard progress store: the card shows up in the
     flashcard "Review only Still learning" filter for this perek */
  var id = quizCardId();
  if (state.progress[id] === "learning") delete state.progress[id];
  else state.progress[id] = "learning";
  saveProgress(state.progress);
  /* re-render the whole question: the tag, and whether Next is open
     for an unanswered question, both depend on this flag */
  renderQuizQuestion();
});
el("quiz-review-btn").addEventListener("click", function () {
  beginQuizRun(quiz.missed, true, false);
});
el("quiz-retry-btn").addEventListener("click", function () {
  beginQuizRun(quiz.all, false, true);
});

el("study-title").addEventListener("click", function () {
  toggleSwitchPanel(el("study-switch"), el("study-title"), function (perek) {
    if (perek !== state.perek) openPerek(perek);
  });
});
el("quiz-title").addEventListener("click", function () {
  toggleSwitchPanel(el("quiz-switch"), el("quiz-title"), function (perek) {
    /* switching perek mid-quiz abandons the run — no best is recorded,
       exactly like quitting back to the mode-choice screen */
    if (perek !== state.perek) openQuiz(perek);
  });
});
el("next-perek-btn").addEventListener("click", function () {
  if (state.perek < state.masechta.perekCount) openPerek(state.perek + 1);
});
el("quiz-next-perek-btn").addEventListener("click", function () {
  if (state.perek < state.masechta.perekCount) openQuiz(state.perek + 1);
});
el("quiz-mode-standard").addEventListener("click", function () {
  saveQuizSettings({ mode: "standard" });
  renderQuizModeSetting();
});
el("quiz-mode-second").addEventListener("click", function () {
  saveQuizSettings({ mode: "second" });
  renderQuizModeSetting();
});

el("reset-perek-btn").addEventListener("click", function () {
  var prefix = state.masechta.id + "-" + state.perek + "-";
  for (var key in state.progress) {
    if (Object.prototype.hasOwnProperty.call(state.progress, key) && key.indexOf(prefix) === 0) {
      delete state.progress[key];
    }
  }
  saveProgress(state.progress);
  if (state.learningOnly) applyFilter();
  state.flipped = false;
  renderCard();
});

document.addEventListener("keydown", function (ev) {
  if (studyView.hidden) return;
  if (ev.key === "ArrowRight") go(1);
  else if (ev.key === "ArrowLeft") go(-1);
});

/* ---------- init ---------- */

renderMasechtaPicker();
renderPerekPicker();
