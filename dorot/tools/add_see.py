"""Add "ראה עוד" lines. python3 -I tools/add_see.py list.txt

Each line of the list: person_id | part of the title | Hebrew reference | Sefaria ref
The line goes into that story and into every story with the same מקור line.
"""
import sys
from pathlib import Path

F = Path(__file__).resolve().parent.parent / "data" / "stories.txt"
lines = F.read_text(encoding="utf8").split("\n")
pid = title = None
where = []  # (pid, title, index of the מקור line)
for i, l in enumerate(lines):
    if l.startswith("## "):
        pid = l[3:].strip()
    elif l.startswith("### "):
        title = l[4:]
    elif l.startswith("מקור:"):
        where.append((pid, title, i))
add = {}
for row in Path(sys.argv[1]).read_text(encoding="utf8").split("\n"):
    if not row.strip():
        continue
    p, t, he, ref = [x.strip() for x in row.split("|")]
    srcs = {lines[i] for q, u, i in where if q == p and t in u}
    if not srcs:
        sys.exit(f"no such story: {p} | {t}")
    for src in srcs:
        add.setdefault(src, []).append(f"ראה עוד: {he} | {ref}")
have = set()
out = []
for i, l in enumerate(lines):
    out.append(l)
    if l.startswith("מקור:") and l in add:
        j = i + 1
        block = []
        while j < len(lines) and not lines[j].startswith(("## ", "### ")):
            block.append(lines[j])
            j += 1
        out.extend(x for x in add[l] if x not in block)
F.write_text("\n".join(out), encoding="utf8")
print("stories with parallels:", len(add))
