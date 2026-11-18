# -*- coding: utf-8 -*-
"""Render a multiple-choice pilot PDF (+ answer key) from qa/mc/brachos-perek-NN-mc.json."""
import json, sys, os, importlib.util
spec = importlib.util.spec_from_file_location('compile_mod', os.path.join(os.path.dirname(__file__), 'compile.py'))
cm = importlib.util.module_from_spec(spec); spec.loader.exec_module(cm)
heb = cm.wrap
nn = sys.argv[1]
data = json.load(open(os.path.join(os.path.dirname(__file__), 'mc', f'brachos-perek-{nn}-mc.json'), encoding='utf-8'))
P = data['perek']
CSS = """
@page { size: Letter; margin: 2.1cm 2cm; }
body { font-family: "Noto Serif","Noto Serif Hebrew",serif; font-size: 12pt; line-height: 1.4; color:#111; }
h1 { font-size: 19pt; margin: 0 0 2pt; }
.sub { color:#444; font-size: 11pt; margin: 0 0 4pt; }
.legend { background:#f4f1ea; border:1px solid #d8d2c4; border-radius:6px; padding:8px 12px; font-size:11pt; margin:12px 0 16px; }
h2 { font-size: 14pt; margin: 18px 0 6px; border-bottom: 1.5px solid #999; padding-bottom:2px; }
.mc { margin: 0 0 12px; page-break-inside: avoid; }
.q { font-weight: 600; }
.tag { display:inline-block; font-family:"Noto Sans",sans-serif; font-size:8.5pt; letter-spacing:.04em; text-transform:uppercase; border:1px solid #8a8271; color:#5a5344; border-radius: 8px; padding: 0 6px; margin-left: 6px; vertical-align: middle;}
.opts { margin: 4px 0 0 22px; }
.opts div { margin: 2px 0; }
.letter { font-weight: 700; margin-right: 6px; }
.key { page-break-before: always; }
.key p { margin: 3px 0; }
.h { unicode-bidi: isolate; direction: rtl; white-space: nowrap; }
footer { margin-top: 24px; font-size: 10pt; color:#555; border-top: 1px solid #bbb; padding-top: 6px;}
"""
letters = ['A','B','C','D']
parts = [f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><title>Mishnah Berachos - Perek {P} - Multiple Choice</title><style>{CSS}</style></head><body>",
 f"<h1>Mishnah Berachos — Multiple Choice</h1>",
 f"<p class='sub'><b>Perek {P}</b> · Built from the locked Perek {P} questions</p>",
 "<div class='legend'><b>How to use:</b> choose the one best answer for each question. Every wrong option is a real alternative from this perek — another sage's opinion, a neighboring case, or the other reading of the same verse — so a wrong pick shows exactly what to review. The answer key is on the last page.</div>"]
cur = None
for i, item in enumerate(data['questions'], 1):
    if item['mishnah'] != cur:
        cur = item['mishnah']; parts.append(f"<h2>Mishnah {cur}</h2>")
    parts.append("<div class='mc'>")
    parts.append(f"<div class='q'>{i}. {heb(item['q'])}<span class='tag'>{item['tag']}</span></div>")
    parts.append("<div class='opts'>")
    for j, opt in enumerate(item['options']):
        parts.append(f"<div><span class='letter'>{letters[j]}.</span>{heb(opt)}</div>")
    parts.append("</div></div>")
parts.append("<div class='key'><h2>Answer Key</h2>")
for i, item in enumerate(data['questions'], 1):
    c = item['correct']
    parts.append(f"<p><b>{i}.</b> ({item['mishnah']}) <b>{letters[c]}</b> — {heb(item['options'][c])}</p>")
parts.append("</div>")
parts.append(f"<footer>Multiple-choice for Perek {P} — distractors drawn from the perek's own opinions and cases; no invented facts. Questions and correct answers are the locked set. Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com</footer>")
parts.append("</body></html>")
out_html = os.path.expanduser(f'~/workspace/mishnayos-flashcards/compiled/brachos-perek-{nn}-multiple-choice.html')
open(out_html, 'w', encoding='utf-8').write(''.join(parts))
from weasyprint import HTML
out_pdf = out_html.replace('.html', '.pdf')
HTML(filename=out_html).write_pdf(out_pdf)
print('wrote', out_pdf)
