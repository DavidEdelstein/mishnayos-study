# -*- coding: utf-8 -*-
"""Compile the FULL-BRACHOS combined PDFs (all 9 perakim, 351 questions) from the
verified set files, in both standing formats. Text PDFs only; flatten on demand."""
import os, importlib.util
spec = importlib.util.spec_from_file_location('cm', os.path.join(os.path.dirname(__file__), 'compile.py'))
cm = importlib.util.module_from_spec(spec); spec.loader.exec_module(cm)
wrap, LEGEND = cm.wrap, cm.LEGEND
BASE = cm.BASE
EXTRA = ".perek { page-break-before: always; font-size: 17pt; margin: 0 0 4px; border-bottom: 2.5px solid #666; padding-bottom: 3px; } .perek:first-of-type { page-break-before: avoid; }"
NOTE = "Complete Maseches Berachos · All nine perakim · Locked set, evidence-verified"

def sections(fmt):
    out = []
    total = 0
    for p in range(1, 10):
        data = cm.load(p)
        total += sum(len(qs) for _, qs in data)
        out.append(f"<h2 class='perek'>Perek {p}</h2>")
        for title, qs in data:
            if fmt == 'stacked':
                out.append(f"<h2>{title}</h2>")
                for i, c in enumerate(qs, 1):
                    out.append(f"<div class='qa'><p class='q'><span class='num'>{i}.</span>{wrap(c['q'])}<span class='tag'>{c['tag']}</span></p><p class='a'>{wrap(c['a'])}</p></div>")
            else:
                out.append(f"<h2>{title}</h2><table><tr><th>Question</th><th>Answer</th></tr>")
                for i, c in enumerate(qs, 1):
                    out.append(f"<tr><td class='q'><span class='num'>{i}.</span>{wrap(c['q'])}<span class='tag'>{c['tag']}</span></td><td class='a'>{wrap(c['a'])}</td></tr>")
                out.append("</table>")
    return out, total

for fmt, css, h1, title, fname in [
    ('stacked', cm.CSS_STACKED, "Mishnah Berachos — Questions &amp; Answers", "Mishnah Berachos - Complete - Q&amp;A", "brachos-complete-questions"),
    ('sbs', cm.CSS_SBS, "Mishnah Berachos — Study Worksheet", "Mishnah Berachos - Complete - Worksheet Side-by-Side", "brachos-complete-worksheet-sidebyside")]:
    body, total = sections(fmt)
    parts = [f"<!DOCTYPE html><html lang='en'><head><meta charset='utf-8'><title>{title}</title><style>{css}{EXTRA}</style></head><body>",
             f"<h1>{h1}</h1>", f"<p class='sub'>{NOTE}</p>", LEGEND] + body + \
            [f"<footer>Complete Maseches Berachos: {total} questions · Every card evidence-checked against the Mishnah text and Bartenura. Found a mistake? Please let us know so we can fix it — yitzedelstein@gmail.com</footer></body></html>"]
    out = os.path.join(BASE, 'compiled', fname + '.html')
    open(out, 'w', encoding='utf-8').write("\n".join(parts))
    print('wrote', out, 'total questions:', total)
