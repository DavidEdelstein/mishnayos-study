# -*- coding: utf-8 -*-
"""Compile a verified Q&A set (qa/sets/brachos-perek-0P.json) into the two standing
formats, each as text PDF (main copy) + flattened PDF (phone-safe):
  compiled/brachos-perek-0P-questions.html/.pdf + -flattened.pdf        (stacked)
  compiled/brachos-perek-0P-worksheet-sidebyside.html/.pdf + -flattened.pdf
Hebrew runs are wrapped in bidi-isolated no-break spans (standing rule).
Usage: python3 compile.py <perek> "<subtitle note>" ; render PDFs with WeasyPrint + pdftoppm/PIL (see compile.sh)
"""
import html, json, os, re, sys

BASE = os.path.expanduser('~/workspace/mishnayos-flashcards')
HEB = re.compile(r'[\u0590-\u05ff][\u0590-\u05ff \t.,;:…\'"״׳()\-–—]*[\u0590-\u05ff]|[\u0590-\u05ff]+')

def wrap(s):
    s = html.escape(s, quote=False)
    return HEB.sub(lambda m: f"<span class='h'>{m.group(0).strip()}</span>", s)

LEGEND = ("<div class='legend'><b>How to read the tags:</b> <b>[Mishnah]</b> = the answer is found in the "
          "Mishnah text itself. <b>[Bartenura]</b> = the answer or explanation is found in the Bartenura "
          "(the Rav) on the Mishnah. “Which opinion is followed” questions report the opinion Bartenura "
          "records as decided; they are not practical halachic rulings.</div>")

CSS_STACKED = """
@page { size: Letter; margin: 1.9cm 1.8cm; }
body { font-family: "Noto Serif","Noto Serif Hebrew",serif; font-size: 12pt; line-height: 1.45; color:#111; }
h1 { font-size: 20pt; margin: 0 0 2pt; } .sub { color:#444; font-size: 11pt; margin: 0 0 4pt; }
.legend { background:#f4f1ea; border:1px solid #d8d2c4; border-radius:6px; padding:8px 12px; font-size:10.5pt; margin:10px 0 6px; }
h2 { font-size: 14.5pt; margin: 18px 0 4px; border-bottom: 1px solid #ccc; padding-bottom: 2px;}
.qa { margin: 0 0 9px; } .q { font-weight: 600; margin: 0 0 1px; } .a { margin: 0 0 0 14px; }
.tag { display:inline-block; font-family:"Noto Sans",sans-serif; font-size:8pt; letter-spacing:.04em; text-transform:uppercase; border:1px solid #8a8271; color:#5a5344; border-radius: 8px; padding: 0 6px; margin-left: 6px; vertical-align: middle;}
.num { color:#6b6350; font-weight:700; margin-right:4px; }
.h { unicode-bidi: isolate; direction: rtl; white-space: nowrap; }
footer { margin-top: 16px; font-size: 9.5pt; color:#555; border-top: 1px solid #bbb; padding-top: 6px;}
"""
CSS_SBS = """
@page { size: Letter landscape; margin: 1.6cm 1.5cm; }
body { font-family: "Noto Serif","Noto Serif Hebrew",serif; font-size: 11.5pt; line-height: 1.4; color:#111; }
h1 { font-size: 19pt; margin: 0 0 2pt; } .sub { color:#444; font-size: 10.5pt; margin: 0 0 4pt; }
.legend { background:#f4f1ea; border:1px solid #d8d2c4; border-radius:6px; padding:7px 11px; font-size:10.5pt; margin:10px 0 14px; }
h2 { font-size: 13.5pt; margin: 16px 0 4px; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-family: "Noto Sans",sans-serif; font-size: 9.5pt; letter-spacing:.05em; text-transform: uppercase; color:#5a5344; border-bottom: 1.5px solid #999; padding: 2px 8px 4px 0; }
td { vertical-align: top; width: 50%; padding: 6px 10px 6px 0; border-bottom: .5pt solid #d8d2c4; }
td.a { padding-left: 14px; border-left: .5pt solid #d8d2c4; }
.q { font-weight: 600; }
.tag { display:inline-block; font-family:"Noto Sans",sans-serif; font-size:8pt; letter-spacing:.04em; text-transform:uppercase; border:1px solid #8a8271; color:#5a5344; border-radius: 8px; padding: 0 6px; margin-left: 6px; vertical-align: middle;}
.num { color:#6b6350; font-weight:700; margin-right:4px; }
.h { unicode-bidi: isolate; direction: rtl; white-space: nowrap; }
tr { page-break-inside: avoid; }
footer { margin-top: 14px; font-size: 9.5pt; color:#555; border-top: 1px solid #bbb; padding-top: 6px;}
"""

def load(p):
    st = json.load(open(os.path.join(BASE, 'qa', 'sets', f'brachos-perek-{p:02d}.json'), encoding='utf-8'))
    return [(f"Mishnah {p}:{m}", st['mishnayos'][str(m)]) for m in sorted((int(k) for k in st['mishnayos']))]

def stacked(p, note):
    data = load(p); total = sum(len(qs) for _, qs in data)
    parts = [f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><title>Mishnah Berachos - Perek {p} - Q&amp;A</title><style>{CSS_STACKED}</style></head><body>",
             "<h1>Mishnah Berachos — Questions &amp; Answers</h1>",
             f"<p class='sub'><b>Perek {p}</b> · {note}</p>", LEGEND]
    for title, qs in data:
        parts.append(f"<h2>{title}</h2>")
        for i, c in enumerate(qs, 1):
            parts.append(f"<div class='qa'><p class='q'><span class='num'>{i}.</span>{wrap(c['q'])}<span class='tag'>{c['tag']}</span></p><p class='a'>{wrap(c['a'])}</p></div>")
    parts.append(f"<footer>Perek {p}: {total} questions · Set verified card-by-card against the Mishnah text and Bartenura (evidence-checked). Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com</footer></body></html>")
    out = os.path.join(BASE, 'compiled', f'brachos-perek-{p:02d}-questions.html')
    open(out, 'w', encoding='utf-8').write("\n".join(parts)); return out, total

def sidebyside(p, note):
    data = load(p); total = sum(len(qs) for _, qs in data)
    parts = [f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><title>Mishnah Berachos - Perek {p} - Worksheet Side-by-Side</title><style>{CSS_SBS}</style></head><body>",
             "<h1>Mishnah Berachos — Study Worksheet</h1>",
             f"<p class='sub'><b>Perek {p}</b> · Side-by-side format: questions on the left, answers on the right. Cover or fold back the right half to test yourself. · {note}</p>", LEGEND]
    for title, qs in data:
        parts.append(f"<h2>{title}</h2><table><tr><th>Question</th><th>Answer</th></tr>")
        for i, c in enumerate(qs, 1):
            parts.append(f"<tr><td class='q'><span class='num'>{i}.</span>{wrap(c['q'])}<span class='tag'>{c['tag']}</span></td><td class='a'>{wrap(c['a'])}</td></tr>")
        parts.append("</table>")
    parts.append(f"<footer>Perek {p}: {total} questions · Side-by-side worksheet edition of the same verified set. Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com</footer></body></html>")
    out = os.path.join(BASE, 'compiled', f'brachos-perek-{p:02d}-worksheet-sidebyside.html')
    open(out, 'w', encoding='utf-8').write("\n".join(parts)); return out, total

if __name__ == '__main__':
    p = int(sys.argv[1]); note = sys.argv[2]
    a, t1 = stacked(p, note); b, t2 = sidebyside(p, note)
    print(a); print(b); print('total questions:', t1)
