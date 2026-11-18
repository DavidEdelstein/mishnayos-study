# -*- coding: utf-8 -*-
"""Fetch + cache the fixed source inputs for the perakim of Avos (Pirkei Avos).

Same deterministic pattern as fetch_sources.py (Brachos), except there is no
handoff package for Avos: Mishnah Hebrew/English and Bartenura Hebrew/English
are both fetched ONCE from the Sefaria API and cached under qa/sources/.
Usage: python3 fetch_sources_avos.py <perek 1-6>
"""
import json, os, sys, urllib.request

BASE = os.path.expanduser('~/workspace/mishnayos-flashcards')
SRC = os.path.join(BASE, 'qa', 'sources')

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'mishnayos-qa/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def as_list(x):
    if x is None: return []
    return [x] if isinstance(x, str) else x

def main(p):
    out_path = os.path.join(SRC, f'avos-{p}.json')
    if os.path.exists(out_path):
        print(f'cache exists, reused: {out_path}'); return
    ch = get(f'https://www.sefaria.org/api/texts/Mishnah_Avot.{p}')
    he_list = as_list(ch.get('he')); en_list = as_list(ch.get('text'))
    data = {'perek': p, 'masechta': 'Avos', 'mishnayos': []}
    for i, he_text in enumerate(he_list, 1):
        b = get(f'https://www.sefaria.org/api/texts/Bartenura_on_Mishnah_Avot.{p}.{i}')
        bhe, ben = as_list(b.get('he')), as_list(b.get('text'))
        data['mishnayos'].append({
            'mishnah': i,
            'mishnah_he': he_text,
            'mishnah_en': en_list[i - 1] if i - 1 < len(en_list) else '',
            'bartenura_he': bhe,
            'bartenura_en': ben,
            'deck_cards': [],
        })
        print(f'  {p}:{i} bartenura segments: {len(bhe)}')
    json.dump(data, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'wrote {out_path}: {len(he_list)} mishnayos')

if __name__ == '__main__':
    main(int(sys.argv[1]))
