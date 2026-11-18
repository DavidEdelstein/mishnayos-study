# -*- coding: utf-8 -*-
"""Fetch + cache the fixed source inputs for one perek of Berachos.

Deterministic inputs for the Q&A review gauntlet:
- Mishnah Hebrew/English: from the handoff package source file (Torat Emet / Davidson),
  never re-fetched.
- Bartenura Hebrew/English: from the Sefaria API, fetched ONCE and cached under
  qa/sources/. If the cache file exists it is reused as-is, so every later run
  (and every reviewer) works from identical source text.
- Deck cards for the perek: extracted from intake data/brachos.json.
Usage: python3 fetch_sources.py <perek 1-9>
"""
import json, os, sys, time, urllib.request

BASE = os.path.expanduser('~/workspace/mishnayos-flashcards')
SRC = os.path.join(BASE, 'qa', 'sources')

def fetch_bartenura(p, m):
    url = f'https://www.sefaria.org/api/texts/Bartenura_on_Mishnah_Berakhot.{p}.{m}'
    req = urllib.request.Request(url, headers={'User-Agent': 'mishnayos-qa/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        d = json.load(r)
    he = d.get('he') or []
    en = d.get('text') or []
    if isinstance(he, str): he = [he]
    if isinstance(en, str): en = [en]
    return he, en

def main(p):
    out_path = os.path.join(SRC, f'berachos-{p}.json')
    if os.path.exists(out_path):
        print(f'cache exists, reused: {out_path}')
        return
    mish = json.load(open(os.path.join(BASE, 'intake/mishnayos-handoff/source/brachos.json'), encoding='utf-8'))
    mp = mish[str(p)]
    deck = json.load(open(os.path.join(BASE, 'intake/mishnayos-handoff/data/brachos.json'), encoding='utf-8'))
    dp = deck[p - 1]
    assert len(mp['he']) == len(dp['mishnayos']), (len(mp['he']), len(dp['mishnayos']))
    data = {'perek': p, 'mishnayos': []}
    for i, he_text in enumerate(mp['he'], 1):
        bhe, ben = fetch_bartenura(p, i)
        data['mishnayos'].append({
            'mishnah': i,
            'mishnah_he': he_text,
            'mishnah_en': mp['en'][i - 1] if i - 1 < len(mp.get('en', [])) else '',
            'bartenura_he': bhe,
            'bartenura_en': ben,
            'deck_cards': dp['mishnayos'][i - 1]['cards'],
        })
        print(f'  {p}:{i} bartenura segments: {len(bhe)}')
        time.sleep(0.3)
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f'wrote {out_path}')

if __name__ == '__main__':
    main(int(sys.argv[1]))
