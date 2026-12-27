#!/usr/bin/env python3
"""Minimal, correct-enough Markdown -> PDF via headless Chromium.

Handles: ATX headings, paragraphs with hard-wrapped lines joined,
blockquotes, bullet/ordered lists with wrapped continuations, tables,
horizontal rules, inline bold/italic/code, and checkbox glyphs.
"""
import html
import os
import re
import shutil
import subprocess
import sys
import tempfile

CHROME = next(
    (c for c in ("chromium", "chromium-browser", "google-chrome", "google-chrome-stable")
     if shutil.which(c)), None)


def inline(s: str) -> str:
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(?<![\w*])\*([^*\n]+?)\*(?![\w*])", r"<em>\1</em>", s)
    s = re.sub(r"`([^`]+?)`", r"<code>\1</code>", s)
    s = s.replace("☐", '<span class="box">&#9744;</span>')
    return s


def convert(md: str) -> str:
    lines = md.split("\n")
    out = []
    i = 0
    n = len(lines)

    def blank(k):
        return k >= n or not lines[k].strip()

    while i < n:
        line = lines[i]

        # fenced code
        if line.strip().startswith("```"):
            i += 1
            buf = []
            while i < n and not lines[i].strip().startswith("```"):
                buf.append(html.escape(lines[i]))
                i += 1
            i += 1
            out.append("<pre><code>" + "\n".join(buf) + "</code></pre>")
            continue

        if not line.strip():
            i += 1
            continue

        # horizontal rule
        if re.fullmatch(r"\s*(?:-{3,}|\*{3,}|_{3,})\s*", line):
            out.append("<hr>")
            i += 1
            continue

        # heading
        m = re.match(r"^(#{1,6})\s+(.*)$", line)
        if m:
            lvl = len(m.group(1))
            out.append(f"<h{lvl}>{inline(m.group(2).strip())}</h{lvl}>")
            i += 1
            continue

        # table
        if "|" in line and i + 1 < n and re.fullmatch(r"\s*\|?[\s:|-]+\|[\s:|-]*\s*", lines[i + 1] or "") and "-" in lines[i + 1]:
            def cells(row):
                row = row.strip()
                if row.startswith("|"):
                    row = row[1:]
                if row.endswith("|"):
                    row = row[:-1]
                return [c.strip() for c in row.split("|")]

            head = cells(line)
            i += 2
            body = []
            while i < n and lines[i].strip() and "|" in lines[i]:
                body.append(cells(lines[i]))
                i += 1
            t = ["<table><thead><tr>"]
            t += [f"<th>{inline(c)}</th>" for c in head]
            t.append("</tr></thead><tbody>")
            for r in body:
                t.append("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>")
            t.append("</tbody></table>")
            out.append("".join(t))
            continue

        # blockquote (consecutive > lines, paragraphs joined)
        if line.lstrip().startswith(">"):
            buf = []
            while i < n and lines[i].lstrip().startswith(">"):
                buf.append(re.sub(r"^\s*>\s?", "", lines[i]))
                i += 1
            paras = []
            cur = []
            for b in buf:
                if not b.strip():
                    if cur:
                        paras.append(" ".join(cur))
                        cur = []
                elif b.strip().startswith("\u2610"):
                    # each checkbox option stays on its own line
                    if cur:
                        paras.append(" ".join(cur))
                        cur = []
                    paras.append(b.strip())
                else:
                    cur.append(b.strip())
            if cur:
                paras.append(" ".join(cur))
            out.append("<blockquote>" + "".join(f"<p>{inline(p)}</p>" for p in paras) + "</blockquote>")
            continue

        # lists
        lm = re.match(r"^(\s*)([-*+]|(\d+)\.)\s+(.*)$", line)
        if lm:
            ordered = lm.group(2)[0].isdigit()
            items = []
            while i < n:
                m2 = re.match(r"^(\s*)([-*+]|(\d+)\.)\s+(.*)$", lines[i])
                if m2:
                    items.append(m2.group(4).strip())
                    i += 1
                elif lines[i].strip() and items and (lines[i].startswith("  ") or lines[i].startswith("\t")):
                    items[-1] += " " + lines[i].strip()
                    i += 1
                elif not lines[i].strip():
                    # blank: continue list only if next non-blank is another item
                    j = i + 1
                    while j < n and not lines[j].strip():
                        j += 1
                    if j < n and re.match(r"^(\s*)([-*+]|(\d+)\.)\s+", lines[j]):
                        i = j
                        continue
                    break
                else:
                    break
            tag = "ol" if ordered else "ul"
            out.append(f"<{tag}>" + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>")
            continue

        # paragraph: join hard-wrapped lines until blank / structural line
        buf = [line.strip()]
        i += 1
        while i < n:
            nxt = lines[i]
            if not nxt.strip():
                break
            if re.match(r"^(#{1,6})\s+", nxt) or nxt.lstrip().startswith(">") \
               or re.fullmatch(r"\s*(?:-{3,}|\*{3,}|_{3,})\s*", nxt) \
               or re.match(r"^\s*([-*+]|(\d+)\.)\s+", nxt) \
               or ("|" in nxt and i + 1 < n and "-" in (lines[i + 1] or "")):
                break
            buf.append(nxt.strip())
            i += 1
        out.append("<p>" + inline(" ".join(buf)) + "</p>")

    return "\n".join(out)


CSS = """
@page { size: letter; margin: 20mm 18mm 18mm 18mm; }
body { font-family: "DejaVu Serif", Georgia, serif; font-size: 10.6pt; line-height: 1.45;
       color: #16181c; max-width: 100%; }
h1 { font-size: 17pt; margin: 0 0 10pt; line-height: 1.25; border-bottom: 2px solid #1c1f24;
     padding-bottom: 6pt; }
h2 { font-size: 12.6pt; margin: 16pt 0 6pt; line-height: 1.3; page-break-after: avoid; }
h3 { font-size: 10.9pt; margin: 12pt 0 5pt; page-break-after: avoid; }
p { margin: 0 0 7pt; text-align: left; }
ul, ol { margin: 0 0 8pt; padding-left: 18pt; }
li { margin-bottom: 3.5pt; }
strong { font-weight: 700; }
blockquote { margin: 8pt 0; padding: 7pt 11pt; border-left: 3px solid #9aa2ad;
             background: #f6f7f9; font-size: 10.2pt; }
blockquote p { margin: 0 0 4pt; }
hr { border: 0; border-top: 1px solid #c9ced6; margin: 13pt 0; }
table { border-collapse: collapse; width: 100%; margin: 8pt 0 10pt; font-size: 9.9pt;
        page-break-inside: avoid; }
th, td { border: 1px solid #b9c0c9; padding: 4pt 6pt; text-align: left; vertical-align: top; }
th { background: #eceff3; font-weight: 700; }
code, pre { font-family: "DejaVu Sans Mono", monospace; font-size: 9.2pt; }
pre { background: #f4f5f7; padding: 7pt; border: 1px solid #dde1e6; white-space: pre-wrap; }
.box { font-size: 11pt; }
"""


def main():
    if len(sys.argv) < 2:
        sys.exit("usage: md2pdf.py input.md [output.pdf]")
    src = os.path.abspath(sys.argv[1])
    dst = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.splitext(src)[0] + ".pdf"
    with open(src, encoding="utf-8") as f:
        body = convert(f.read())
    doc = (f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head>"
           f"<body>{body}</body></html>")
    tmpdir = tempfile.mkdtemp(prefix="md2pdf-")
    html_path = os.path.join(tmpdir, "doc.html")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(doc)
    if not CHROME:
        sys.exit("no chromium binary found")
    cmd = [CHROME, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
           "--print-to-pdf-no-header", f"--print-to-pdf={dst}", "file://" + html_path]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
    if not os.path.exists(dst) or os.path.getsize(dst) == 0:
        sys.stderr.write(r.stdout + r.stderr)
        sys.exit("pdf generation failed")
    print(f"ok {dst} {os.path.getsize(dst)} bytes")


if __name__ == "__main__":
    main()
