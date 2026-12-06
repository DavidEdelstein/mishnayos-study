# Mishnah Mastery

Questions and answers on Mishnayos — basic *pshat*, who said what, and rulings —
built perek by perek from the Mishnah text and Bartenura, and verified
card-by-card against those sources.

**Status:** Maseches Berachos (351 questions) and Maseches Avos (552 questions)
complete — 903 Q&A questions and 903 multiple-choice questions, each in three
printable formats. More masechtos to follow.

## What's here

- `data/` — the question sets (JSON). `*-perek-0N.json` are the Q&A sets;
  `mc-*.json` are the matching multiple-choice sets. Every card carries an
  `evidence` field quoting the exact Hebrew span of Mishnah or Bartenura it
  rests on.
- `pdfs/` — ready-to-print PDFs per perek and per complete masechta, in three
  formats: stacked Q&A, side-by-side worksheet (fold/cover to self-test), and
  multiple choice with an answer key.
- `qa/` — the verification and build harness. `verify_set*.py` mechanically
  checks that every card's evidence quote literally appears in the cached
  source (Mishnah or Bartenura, per its tag); `compile*.py` / `mc_build*.py`
  render the PDFs. New material enters only through this gauntlet.
- `app/` — the study app (see `app/README.md`).

## Run the app locally

The app is a plain static site — no build step, no backend. It just needs to be
served over HTTP (opening `app/index.html` as a file will not work: browsers
block the data loading, and the app will say it could not load the questions).

1. Download this repo (green **Code** button → **Download ZIP**) and unzip it,
   or clone it.
2. In a terminal, go into the unzipped folder — the one containing `app/` and
   `data/` — and run:

   ```
   python -m http.server 8000
   ```

   (If `python` is not recognized, try `py -m http.server 8000`.)
3. In Chrome, open **http://localhost:8000/app/**

To see it on your phone before launch: while the server is running, open
`http://<your-computer's-local-IP>:8000/app/` on a phone connected to the same
Wi-Fi (on Windows, `ipconfig` shows the IP; allow Python through the firewall
on your private network if asked). The layout is responsive — it adjusts to
the screen — and Chrome's device toolbar (F12, then Ctrl+Shift+M) emulates a
phone on the desktop.

## Rules the sets are built by

- Answers from the Mishnah text are tagged [Mishnah]; anything explained by
  Bartenura is tagged [Bartenura], and Bartenura's wording governs.
- Where Bartenura states which opinion is followed, that becomes a question
  about the decided opinion — never a practical halachic ruling.
- Transliteration is Ashkenazi (Shabbos, not Shabbat).
- Multiple-choice distractors are always real alternatives from the Mishnah's
  own world — the opposing opinion, a neighboring case, an attribution swap —
  never silly or trick options.

## How accuracy is verified

This material is produced with AI assistance, and we don't ask anyone to trust
it on faith. The process is the guarantee, and it is documented here so anyone
can judge it.

1. **Sources are fixed first.** For each perek, the Mishnah text and
   Bartenura's commentary are captured once and stored. Drafting works only
   from those fixed texts — never from memory or a shifting online page.
2. **Every answer must show its source.** Each question-and-answer card
   carries an `evidence` field quoting the exact Hebrew words of the Mishnah
   or Bartenura that the answer rests on. A card without a quote does not
   enter the set.
3. **A program checks every quote, word for word.** Before a perek is
   accepted, a script (`qa/verify_set.py`) mechanically confirms that each
   card's evidence quote literally appears in the correct source — Mishnah
   quotes in the Mishnah, Bartenura quotes in Bartenura — together with the
   tagging and coverage rules above. The check is deterministic: same sets,
   same sources, same result, every time. Nothing is locked until it passes.
4. **Everything is built from the verified sets.** The app loads the sets
   directly, and the PDFs are compiled from them — never the other way
   around. Whatever format you read traces back to the same checked data.

What this process can and cannot promise: the mechanical check guarantees
that no answer is invented — every answer is anchored to a real, quoted line
of the Mishnah or Bartenura, verified by a program rather than by someone's
impression. What no automated check can fully judge is translation and
interpretation: how a Hebrew line is best rendered in English, or which of a
commentator's explanations to present. Errors of that ordinary, human kind
are possible. That is why the evidence quotes stay visible in the data for
anyone to inspect, and why corrections (below) are part of the system: a
reported mistake is checked against the sources, fixed in the set,
re-verified, and republished.

## Corrections

Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com.
Corrections are verified against the sources, folded back into the sets, and
recompiled.
