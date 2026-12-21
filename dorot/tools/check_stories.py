"""Checks every story against the rules in tools/STORY_GUIDE.md and reports progress.

  python3 tools/check_stories.py            progress, and problems in the stories already rewritten
  python3 tools/check_stories.py --todo     also list the sages whose stories still wait
A story counts as rewritten when it has a "מפרשים:" line. Exit code 1 when a rewritten story breaks a rule.
"""
import collections, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
F = Path(__file__).resolve().parent.parent / "data" / "stories.txt"

pid, stories = None, []
for line in F.read_text(encoding="utf8").split("\n"):
    if line.startswith("## "):
        pid = line[3:].strip()
    elif line.startswith("### "):
        stories.append({"pid": pid, "title": line[4:].strip(), "lines": [], "src": ""})
    elif stories and line.startswith("מקור:"):
        stories[-1]["src"] = line
    elif stories and line.strip() and not line.startswith("#!"):
        stories[-1]["lines"].append(line.strip())

problems, done, todo = [], set(), collections.Counter()
for s in stories:
    by = [l for l in s["lines"] if l.startswith("מפרשים:")]
    if not by:
        todo[s["pid"]] += 1
        continue
    done.add(s["src"])
    who = f'{s["pid"]} :: {s["title"]}'
    body = [l for l in s["lines"] if not l.startswith(("מפרשים:", "מסר:", "רקע:", "== "))]
    bad = lambda m: problems.append(f"{who}: {m}")
    if not any(l.startswith("רקע:") for l in s["lines"]):
        bad("אין רקע: מי הדמויות ומה צריך לדעת לפני הסיפור")
    lesson = [l for l in s["lines"] if l.startswith("מסר:")]
    if not lesson or len(re.sub(r"\{\{.*?\}\}", "", lesson[0])) < 90:
        bad("המסר חסר או קצר מדי: צריך להסביר מה לומדים ולמה, מתוך הסיפור")
    for l in body:
        plain = re.sub(r"\{\{.*?\}\}", "", l)
        if l.startswith("@"):
            if not re.match(r"^@[^:]{2,40}: \S", l):
                bad(f"שורת דיבור לא תקינה: {l[:40]}")
        elif re.search(r':\s*"', plain):
            bad(f'דיבור ישיר בתוך פסקה, צריך שורת "@דובר:": {plain[:50]}')
        if len(plain) > 420:
            bad(f"פסקה ארוכה מדי ({len(plain)} תווים): {plain[:40]}")
    for l in s["lines"]:
        if l.count("{{") != l.count("}}"):
            bad("סוגריים {{ }} לא מאוזנים")

total = len({s["src"] for s in stories})
print(f"rewritten: {len(done)} of {total} stories; problems: {len(problems)}")
print("\n".join(problems))
if "--todo" in sys.argv:
    print("waiting:", ", ".join(f"{p}({n})" for p, n in todo.items()))
sys.exit(1 if problems else 0)
