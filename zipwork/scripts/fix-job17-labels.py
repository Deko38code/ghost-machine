#!/usr/bin/env python3
"""Correct Job 17 photo labels/alt so each matches the photo it is attached to.
Photo 02 is the fence+curb strip; photo 03 is the painted wall with broom;
photo 04 is the wooden gate corner; photo 05 is the gas meter. Two pairs were swapped.
Additive/corrective only: no other line is touched."""
import io, sys, shutil, time, os

P = '/home/ghost694/junkalot/src/app/portfolio/page.tsx'
BAK = P + '.bak-job17labels-' + time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
shutil.copy2(P, BAK)
src = io.open(P, encoding='utf-8').read()

PAIRS = [
 # (old src tag, new full line body pieces)
 ('job17-walnut-creek-foreclosure-02.jpg',
  'alt: "Cleared planting strip along the fence and concrete curb after the cleanout", label: "Curb line cleared", badge: "AFTER 2"'),
 ('job17-walnut-creek-foreclosure-03.jpg',
  'alt: "Ground beside the painted wall swept clean after the back yard was cleared", label: "Wall side swept", badge: "AFTER 3"'),
 ('job17-walnut-creek-foreclosure-04.jpg',
  'alt: "Concrete apron at the wooden gate corner after the cleanout", label: "Gate corner", badge: "AFTER 4"'),
 ('job17-walnut-creek-foreclosure-05.jpg',
  'alt: "Ground below the gas meter, pipes and shut-off valve after the cleanout", label: "Gas meter corner", badge: "AFTER 5"'),
]

lines = src.split('\n')
done = []
for tag, newbody in PAIRS:
    hits = [i for i, l in enumerate(lines) if tag in l and '/images/portfolio/' in l]
    if len(hits) != 1:
        print('ABORT: %s found on %d lines' % (tag, len(hits))); sys.exit(2)
    i = hits[0]
    line = lines[i]
    # rebuild only the alt/label/badge part, keep src and surrounding syntax
    head = line[:line.index('alt:')]
    tail = ' },'
    if not line.rstrip().endswith('},'):
        print('ABORT: unexpected line shape for %s' % tag); sys.exit(2)
    lines[i] = head + newbody + tail
    done.append(tag)

out = '\n'.join(lines)
io.open(P, 'w', encoding='utf-8').write(out)
print('BACKUP', BAK)
for tag in done:
    print('PATCHED', tag)
