#!/bin/bash
# usage: compile.sh <perek-2digit> "<note>"
set -e
P=$1; NOTE=$2
cd ~/workspace/mishnayos-flashcards
python3 qa/compile.py $((10#$P)) "$NOTE"
ls /tmp/pdfvenv/bin/python >/dev/null 2>&1 || { python3 -m venv /tmp/pdfvenv && /tmp/pdfvenv/bin/pip -q install weasyprint; }
for kind in questions worksheet-sidebyside; do
  h="compiled/brachos-perek-$P-$kind.html"
  t="/tmp/cp-$P-$kind.pdf"
  /tmp/pdfvenv/bin/python -c "from weasyprint import HTML; HTML('$h').write_pdf('$t')"
  cp "$t" "compiled/brachos-perek-$P-$kind.pdf"
  rm -rf /tmp/cf-$P-$kind && mkdir -p /tmp/cf-$P-$kind
  pdftoppm -png -r 300 "$t" /tmp/cf-$P-$kind/p
  python3 - "$P" "$kind" <<'PYEOF'
from PIL import Image
import glob, sys
P, kind = sys.argv[1], sys.argv[2]
pages = sorted(glob.glob(f'/tmp/cf-{P}-{kind}/p-*.png'))
imgs = [Image.open(p).convert('RGB') for p in pages]
imgs[0].save(f'/home/hatch/workspace/mishnayos-flashcards/compiled/brachos-perek-{P}-{kind}-flattened.pdf', save_all=True, append_images=imgs[1:], resolution=300.0)
print(f'{kind}: text + flattened done, {len(pages)} pages')
PYEOF
done
