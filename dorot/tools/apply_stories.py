"""Apply rewritten stories. python3 -I tools/apply_stories.py patch.txt

The patch holds "## person_id" / "### title" blocks (as in data/stories.txt, without the מקור line).
A block replaces that story (its "ראה עוד" lines are kept), and every other story that has the same מקור line (the same passage told under
another sage). Titles and מקור lines stay as they are.
"""
import re, sys
from pathlib import Path

F = Path(__file__).resolve().parent.parent / "data" / "stories.txt"


def parse(text):
    out, pid = [], None
    for line in text.split("\n"):
        if line.startswith("## "):
            pid = line[3:].strip()
        elif line.startswith("### "):
            out.append({"pid": pid, "title": line[4:].strip(), "src": None, "body": []})
        elif out and line.startswith("מקור:"):
            out[-1]["src"] = line
        elif out and line.strip() and not line.startswith("#!"):
            out[-1]["body"].append(line.rstrip())
    return out


patch = parse(Path(sys.argv[1]).read_text(encoding="utf8"))
stories = parse(F.read_text(encoding="utf8"))
key = {(s["pid"], s["title"]): s["src"] for s in stories}
new = {}
for p in patch:
    k = (p["pid"], p["title"])
    if k not in key:
        sys.exit(f"no such story: {k}")
    new[key[k]] = p["body"]
lines, out, skip, n = F.read_text(encoding="utf8").split("\n"), [], False, 0
for line in lines:
    if line.startswith("## ") or line.startswith("### "):
        if skip:
            out.append("")
        skip = False
    if skip:
        if line.startswith("ראה עוד:"):
            out.append(line)
        continue
    out.append(line)
    if line.startswith("מקור:") and line in new:
        out.extend(new[line])
        skip, n = True, n + 1
if skip:
    out.append("")
F.write_text("\n".join(out).rstrip("\n") + "\n", encoding="utf8")
print("replaced", n)
