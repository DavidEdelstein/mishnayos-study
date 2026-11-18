# -*- coding: utf-8 -*-
"""Compile a verified Avos Q&A set (qa/sets/avos-perek-0P.json) into the two standing
Q&A formats (stacked + side-by-side), mirroring compile.py (Brachos).
Usage: python3 compile_avos.py <perek> "<subtitle note>" — writes HTML masters to compiled/."""
import html, json, os, re, sys, importlib.util
spec = importlib.util.spec_from_file_location('cm', os.path.join(os.path.dirname(__file__), 'compile.py'))
cm = importlib.util.module_from_spec(spec); spec.loader.exec_module(cm)
wrap, LEGEND, CSS_STACKED, CSS_SBS = cm.wrap, cm.LEGEND, cm.CSS_STACKED, cm.CSS_SBS
BASE = cm.BASE

def load(p):
    st = json.load(open(os.path.join(BASE, 'qa', 'sets', f'avos-perek-{p:02d}.json'), encoding='utf-8'))
    return [(f"Mishnah {p}:{m}", st['mishnayos'][str(m)]) for m in sorted((int(k) for k in st['mishnayos']))]

def stacked(p, note):
    data = load(p); total = sum(len(qs) for _, qs in data)
    parts = [f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><title>Mishnah Avos - Perek {p} - Q&amp;A</title><style>{CSS_STACKED}</style></head><body>",
             "<h1>Mishnah Avos — Questions &amp; Answers</h1>",
             f"<p class='sub'><b>Perek {p}</b> · {note}</p>", LEGEND]
    for title, qs in data:
        parts.append(f"<h2>{title}</h2>")
        for i, c in enumerate(qs, 1):
            parts.append(f"<div class='qa'><p class='q'><span class='num'>{i}.</span>{wrap(c['q'])}<span class='tag'>{c['tag']}</span></p><p class='a'>{wrap(c['a'])}</p></div>")
    parts.append(f"<footer>Perek {p}: {total} questions · Set verified card-by-card against the Mishnah text and Bartenura (evidence-checked). Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com</footer></body></html>")
    out = os.path.join(BASE, 'compiled', f'avos-perek-{p:02d}-questions.html')
    open(out, 'w', encoding='utf-8').write("\n".join(parts)); return out, total

def sidebyside(p, note):
    data = load(p); total = sum(len(qs) for _, qs in data)
    parts = [f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><title>Mishnah Avos - Perek {p} - Worksheet Side-by-Side</title><style>{CSS_SBS}</style></head><body>",
             "<h1>Mishnah Avos — Study Worksheet</h1>",
             f"<p class='sub'><b>Perek {p}</b> · Side-by-side format: questions on the left, answers on the right. Cover or fold back the right half to test yourself. · {note}</p>", LEGEND]
    for title, qs in data:
        parts.append(f"<h2>{title}</h2><table><tr><th>Question</th><th>Answer</th></tr>")
        for i, c in enumerate(qs, 1):
            parts.append(f"<tr><td class='q'><span class='num'>{i}.</span>{wrap(c['q'])}<span class='tag'>{c['tag']}</span></td><td class='a'>{wrap(c['a'])}</td></tr>")
        parts.append("</table>")
    parts.append(f"<footer>Perek {p}: {total} questions · Side-by-side worksheet edition of the same verified set. Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com</footer></body></html>")
    out = os.path.join(BASE, 'compiled', f'avos-perek-{p:02d}-worksheet-sidebyside.html')
    open(out, 'w', encoding='utf-8').write("\n".join(parts)); return out, total

if __name__ == '__main__':
    p = int(sys.argv[1]); note = sys.argv[2]
    a, t1 = stacked(p, note); b, t2 = sidebyside(p, note)
    print(a); print(b); print('total questions:', t1)
