"use strict";

/*
 * Mishnayos Study — Flashcards (first slice)
 * Static app: loads Q&A set JSON from ../data/, no build step, no backend.
 * Progress (known / still learning, per card) lives in localStorage only.
 */

var MASECHTOS = [
  { id: "brachos", display: "Berachos", perekCount: 9, totals: [28, 38, 34, 36, 34, 54, 34, 48, 45] },
  { id: "avos", display: "Avos", perekCount: 6, totals: [83, 84, 102, 111, 113, 59] }
];

var STORAGE_KEY = "mishnayos-study-progress-v1";
var SELECTION_KEY = "mishnayos-study-selection-v1";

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
  progress: loadProgress()
};

/* ---------- dom ---------- */

function el(id) { return document.getElementById(id); }

var pickerView = el("picker-view");
var studyView = el("study-view");
var masechtaPicker = el("masechta-picker");
var perekPicker = el("perek-picker");
var pickerStatus = el("picker-status");
var studyTitle = el("study-title");
var progressText = el("progress-text");
var deckPosition = el("deck-position");
var progressFill = el("progress-fill");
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

      btn.appendChild(name);
      btn.appendChild(prog);
      btn.addEventListener("click", function () { openPerek(perek); });
      perekPicker.appendChild(btn);
    })(p);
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
      pickerView.hidden = true;
      studyView.hidden = false;
      studyTitle.textContent = m.display + " — Perek " + perek;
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
  var known = knownCountFor(state.progress, state.masechta.id, state.perek);
  progressText.textContent = known + " of " + total + " known";
  progressFill.style.width = total ? Math.round((known / total) * 100) + "%" : "0%";
  deckPosition.textContent = state.deck.length
    ? "Card " + (state.index + 1) + " of " + state.deck.length
    : "";
}

function renderCard() {
  renderProgress();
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

el("back-btn").addEventListener("click", function () {
  studyView.hidden = true;
  pickerView.hidden = false;
  renderPerekPicker();
  window.scrollTo(0, 0);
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
