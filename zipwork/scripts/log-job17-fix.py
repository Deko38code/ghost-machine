#!/usr/bin/env python3
"""Append (never rewrite) the Job 17 label/copy correction to Junkalot's invoice worklog."""
import json, io, time

ROOT = '/home/ghost694/junkalot/data'
BUILD = 'HVxZTB_RmK9RhswyhgEym'
ts = time.gmtime()
hhmm = time.strftime('%H:%M', ts)

title = ('Portfolio Job 17 photo labels corrected and copy matched to the photos: corrects the 21:08 entry - '
         'photos 02 and 03 and photos 04 and 05 were labelled with each other\'s subject (the fence-and-curb '
         'strip read "wall side", the painted wall read "curb line", the wooden gate read "gas meter corner", '
         'the gas meter read "gate corner"). Labels are now locational (fence line, curb strip, wall side, '
         'gate corner, gas meter, shed corner) and the card description no longer claims leaf litter was '
         'cleared along the shed where the shed photo still shows surface litter.')

verified = ('build %s live on :5006 and https://junkalot.co (/api/version update.phase=done, pending null); '
            'https://junkalot.co/portfolio 200 and carries all six job17 photos (jpg and webp HTTP 200); '
            'served alts match the photos; headless Chrome at 360x640, 390x844, 414x896, 1440x900, '
            '1920x1080: 0px horizontal overflow, 20px phone gutters (164px at 1440, 404px at 1920), '
            '6/6 card images loaded, frames 4:3; portfolio guard 309/309 variants; handoff only after '
            'scripts/client-activity.mjs reported no client active') % BUILD

rec = {
    'date': time.strftime('%Y-%m-%d', ts),
    'time_utc': hhmm,
    'project': 'junkalot.co',
    'kind': 'fix',
    'title': title,
    'builds': [BUILD],
    'verified': verified,
}
with io.open(ROOT + '/invoice-worklog.jsonl', 'a', encoding='utf-8') as f:
    f.write(json.dumps(rec, ensure_ascii=False) + '\n')

block = """## {t} UTC - Job 17 photo labels corrected ({b})

- **Kind:** fix (correction)
- **Title:** {ti}
- **Build:** {b} (live)
- **Verified:** {v}
- **Note:** append-only correction - the 21:08 UTC job 17 entry stands as written; this line records
  what it corrected. No image, name or build was removed.

- {t} UTC - fix - **Portfolio Job 17: photo labels corrected, copy matched to the photos** - builds {b} - verified 0px overflow at all five viewports, 6/6 images, live
""".format(t=hhmm, b=BUILD, ti=title, v=verified)

with io.open(ROOT + '/invoice-worklog-2026-12-01.md', 'a', encoding='utf-8') as f:
    f.write('\n' + block)
print('LOGGED', hhmm, BUILD)
