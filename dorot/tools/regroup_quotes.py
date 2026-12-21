"""Regroup data/quotes.txt by person, in the order of the people list, dropping repeated quotes.
Each person's own quotes come first, then "### נאמר עליו" and the quotes said about them.

  python3 tools/regroup_quotes.py ORDER [BLOCKS]

ORDER: one "id<TAB>…" line per person, in the order of the site.
BLOCKS (optional): a file of whole person blocks ("## id" …) that replace those people's blocks."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
src = ROOT / "data" / "quotes.txt"
order = {l.split("\t")[0]: i for i, l in enumerate(Path(sys.argv[1]).read_text(encoding="utf8").splitlines())}
repl = Path(sys.argv[2]).read_text(encoding="utf8") if len(sys.argv) > 2 else ""
gone = set(re.findall(r"^## ([^+\s]\S*)", repl, re.M))  # "## +id" adds to a block instead

lines, skip = [], False
for raw in src.read_text(encoding="utf8").split("\n"):
    if raw.startswith("## "):
        skip = raw[3:].strip() in gone
    if not skip:
        lines.append(raw)
lines += repl.split("\n")

own, about, seen, head = {}, {}, set(), []
pid, cur, ab = None, None, False
for raw in lines:
    line = raw.rstrip()
    if pid is None and line.startswith("#!"):
        head.append(line)
        continue
    if line.startswith("## "):
        pid, ab, cur = line[3:].strip().lstrip("+"), False, None
        continue
    if line.startswith("### "):
        ab, cur = line[4:].strip().startswith("נאמר"), None
        continue
    if not line.strip() or line.startswith("#!"):
        continue
    if line.startswith("> "):
        key = (pid, ab, re.sub(r"\s+", " ", line[2:].strip())[:40])
        if key in seen:
            cur = None
            continue
        seen.add(key)
        cur = [line]
        (about if ab else own).setdefault(pid, []).append(cur)
    elif cur is not None:
        cur.append(line)

out = head + [""] if head else []
for p in sorted(set(own) | set(about), key=lambda x: order.get(x, 10**6)):
    out.append(f"## {p}")
    for q in own.get(p, []):
        out += q + [""]
    if about.get(p):
        out.append("### נאמר עליו")
        for q in about[p]:
            out += q + [""]
    out.append("")
src.write_text("\n".join(out).rstrip() + "\n", encoding="utf8")
print("people", len(set(own) | set(about)), "quotes", sum(map(len, own.values())), "said", sum(map(len, about.values())))
