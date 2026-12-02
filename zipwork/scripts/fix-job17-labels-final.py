#!/usr/bin/env python3
"""Job 17 photo copy: make each label/alt describe what the photo actually shows.
Locational labels; no claim a photo contradicts (shed shot still has surface leaf litter).
Idempotent: rewrites only the alt/label inside each job17 photo line."""
import io, sys, shutil, time

P = '/home/ghost694/junkalot/src/app/portfolio/page.tsx'
BAK = P + '.bak-job17labels-final-' + time.strftime('%Y%m%dT%H%M%SZ', time.gmtime())
shutil.copy2(P, BAK)
src = io.open(P, encoding='utf-8').read()

FINAL = {
 'job17-walnut-creek-foreclosure-01.jpg': ('Ground along the wooden fence line behind the back yard gate', 'Fence line'),
 'job17-walnut-creek-foreclosure-02.jpg': ('Planting strip between the wooden fence and the concrete curb', 'Curb strip'),
 'job17-walnut-creek-foreclosure-03.jpg': ('Ground beside the painted wall after sweeping, broom visible at the edge', 'Wall side'),
 'job17-walnut-creek-foreclosure-04.jpg': ('Concrete apron at the wooden gate corner', 'Gate corner'),
 'job17-walnut-creek-foreclosure-05.jpg': ('Gas meter, pipes and shut-off valve beside the shed wall', 'Gas meter'),
 'job17-walnut-creek-foreclosure-06.jpg': ('Ground along the shed wall', 'Shed corner'),
}

lines = src.split('\n')
for tag, (alt, label) in FINAL.items():
    hits = [i for i, l in enumerate(lines) if tag in l and '/images/portfolio/' in l]
    if len(hits) != 1:
        print('ABORT: %s on %d lines' % (tag, len(hits))); sys.exit(2)
    i = hits[0]
    line = lines[i]
    head = line[:line.index('alt:')]
    tail = ' },'
    badge = line[line.index('badge:'):].rstrip()
    if badge.endswith('},'):
        badge = badge[:-2].rstrip()
    lines[i] = head + 'alt: "%s", label: "%s", %s },' % (alt, label, badge)
    print('SET', tag, '->', label)

OLD_DESC = 'Foreclosure backyard cleanout — overgrown brush, leaf litter and accumulated yard debris cleared out along the fence lines, gate, shed and gas meter, leaving the back yard swept, open and ready for the next owner.'
NEW_DESC = 'Foreclosure backyard cleanout — brush and accumulated yard debris removed along the fence lines, gate, shed and gas meter, leaving the back yard open and ready for the next owner.'
if OLD_DESC in src:
    print('DESC: updated')

out = '\n'.join(lines).replace(OLD_DESC, NEW_DESC)
io.open(P, 'w', encoding='utf-8').write(out)
print('BACKUP', BAK)
