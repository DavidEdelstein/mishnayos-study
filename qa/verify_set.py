# -*- coding: utf-8 -*-
"""Deterministic verification of a proposed Q&A set against the cached sources.

Set file format (qa/sets/brachos-perek-0P.json):
{"perek": P, "mishnayos": {"1": [{"tag": "Mishnah"|"Bartenura", "q": "...", "a": "...",
 "evidence": "<exact Hebrew span copied from the source>", "gloss": true (optional)}]}}

Checks (all mechanical; any FAIL must be fixed or the card dropped/flagged uncertain):
1. Every Mishnah of the perek is present, with at least 1 card; tags are valid.
2. EVIDENCE: the card's evidence span, after normalization (nikud stripped,
   punctuation/whitespace collapsed), must literally occur in the cached source
   for that Mishnah -- Mishnah Hebrew for [Mishnah] cards, Bartenura Hebrew for
   [Bartenura] cards. A [Mishnah] card may cite Bartenura only with "gloss": true
   (the Perek 2 F3 pattern), and that is reported.
3. HALACHA: a card claiming a decided ruling (its answer says the halacha follows /
   does not follow an opinion) must be [Bartenura] and its evidence span must
   contain the word הלכה in the Bartenura text.
4. LINT: no Sephardi transliteration forms (Shabbat etc.) in the Latin text;
   no duplicate questions in the perek; every question ends with '?';
   every answer non-empty.
Usage: python3 verify_set.py <set.json>   (exit 0 = PASS)
"""
import json, os, re, sys, unicodedata

BASE = os.path.expanduser('~/workspace/mishnayos-flashcards')
NIKUD = re.compile(r'[\u0591-\u05c7]')
PUNCT = re.compile(r'[^\w\u0590-\u05ff]+', re.UNICODE)
LINT = ['shabbat', ' tallit ', 'sukkot', 'matzah']  # Sephardi forms to flag (Ashkenazi standard)
HALACHA_PAT = re.compile(r'(halacha (is|follows|does not follow|for)|which opinions? (is|are) followed|is the halacha like)', re.I)

def norm(s):
    s = unicodedata.normalize('NFC', s or '')
    s = NIKUD.sub('', s)
    s = PUNCT.sub(' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def main(path):
    st = json.load(open(path, encoding='utf-8'))
    p = st['perek']
    src = json.load(open(os.path.join(BASE, 'qa', 'sources', f'berachos-{p}.json'), encoding='utf-8'))
    srcmap = {m['mishnah']: m for m in src['mishnayos']}
    fails, warns, total = [], [], 0
    seen_q = {}
    for mk, cards in sorted(st['mishnayos'].items(), key=lambda kv: int(kv[0])):
        m = int(mk)
        if m not in srcmap:
            fails.append(f'{p}:{m} not a Mishnah of this perek'); continue
        mish_he = norm(re.sub(r'<[^>]+>', ' ', srcmap[m]['mishnah_he']))
        bart_he = norm(re.sub(r'<[^>]+>', ' ', ' '.join(srcmap[m]['bartenura_he'])))
        if not cards:
            fails.append(f'{p}:{m} has no cards'); continue
        for i, c in enumerate(cards, 1):
            total += 1
            ref = f'{p}:{m} card {i}'
            if c.get('tag') not in ('Mishnah', 'Bartenura'):
                fails.append(f'{ref}: bad tag {c.get("tag")!r}'); continue
            q, a, ev = c.get('q', ''), c.get('a', ''), norm(c.get('evidence', ''))
            if not q.strip().endswith('?'): fails.append(f'{ref}: question does not end with ?')
            if not a.strip(): fails.append(f'{ref}: empty answer')
            if not ev: fails.append(f'{ref}: NO EVIDENCE SPAN'); continue
            in_mish, in_bart = ev in mish_he, ev in bart_he
            if c['tag'] == 'Mishnah':
                if in_mish: pass
                elif in_bart and c.get('gloss'): warns.append(f'{ref}: [Mishnah] card evidence in Bartenura (gloss, allowed)')
                else: fails.append(f'{ref}: [Mishnah] evidence NOT FOUND in Mishnah text')
            else:
                if in_bart: pass
                elif in_mish: fails.append(f'{ref}: [Bartenura] evidence found in Mishnah, not Bartenura — retag or re-evidence')
                else: fails.append(f'{ref}: [Bartenura] evidence NOT FOUND in Bartenura text')
            if HALACHA_PAT.search(a) or HALACHA_PAT.search(q):
                if c['tag'] != 'Bartenura': fails.append(f'{ref}: halacha-ruling card not tagged [Bartenura]')
                elif 'הלכה' not in ev: fails.append(f'{ref}: halacha-ruling card evidence lacks the word הלכה')
            latin = re.sub(r'<[^>]+>', ' ', q + ' ' + a)
            latin = ''.join(ch for ch in latin if ord(ch) > 127 or ch.isalpha() or ch.isspace())
            low = ' ' + re.sub(r'[^\x00-\x7f]+', ' ', latin).lower() + ' '
            for bad in LINT:
                if bad in low: fails.append(f'{ref}: transliteration lint — {bad.strip()!r} found')
            nq = norm(q).lower()
            # Duplicate rule scoped per-Mishnah (refined 2026-11-15): the locked deck
            # deliberately repeats a stem across DIFFERENT Mishnayos (e.g. "What did
            # Rabban Gamliel answer?" in each of the three Gamliel stories of Perek 2),
            # disambiguated by its Mishnah section. A duplicate within the SAME Mishnah
            # is still a failure.
            dkey = (m, nq)
            if dkey in seen_q: fails.append(f'{ref}: duplicate question of {seen_q[dkey]}')
            seen_q[dkey] = ref
    for m in srcmap:
        if str(m) not in st['mishnayos']: fails.append(f'{p}:{m} MISSING from set')
    print(f'perek {p}: {total} cards checked')
    for w in warns: print('  WARN', w)
    for f in fails: print('  FAIL', f)
    print('RESULT:', 'PASS' if not fails else f'FAIL ({len(fails)})')
    return 0 if not fails else 1

if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
