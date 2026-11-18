# Mishnayos Study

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

## Rules the sets are built by

- Answers from the Mishnah text are tagged [Mishnah]; anything explained by
  Bartenura is tagged [Bartenura], and Bartenura's wording governs.
- Where Bartenura states which opinion is followed, that becomes a question
  about the decided opinion — never a practical halachic ruling.
- Transliteration is Ashkenazi (Shabbos, not Shabbat).
- Multiple-choice distractors are always real alternatives from the Mishnah's
  own world — the opposing opinion, a neighboring case, an attribution swap —
  never silly or trick options.

## Corrections

Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com.
Corrections are verified against the sources, folded back into the sets, and
recompiled.
