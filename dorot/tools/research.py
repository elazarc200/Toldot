"""Research pack for writing a story: the original with what comes before and after it, and the commentators.

  python3 -I tools/research.py <sefaria-folder> <person_id> [title-substring]

Downloads (once) Steinsaltz and Rashi for the tractate from the public Sefaria export into <folder>/com/.
"""
import json, re, sys, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEF = Path(sys.argv[1])
BASE = "https://storage.googleapis.com/sefaria-export/json/Talmud/Bavli"
SEDER = {
    "Seder Zeraim": "Berakhot",
    "Seder Moed": "Shabbat Eruvin Pesachim Yoma Sukkah Beitzah Rosh_Hashanah Taanit Megillah Moed_Katan Chagigah",
    "Seder Nashim": "Yevamot Ketubot Nedarim Nazir Sotah Gittin Kiddushin",
    "Seder Nezikin": "Bava_Kamma Bava_Metzia Bava_Batra Sanhedrin Makkot Shevuot Avodah_Zarah Horayot",
    "Seder Kodashim": "Zevachim Menachot Chullin Bekhorot Arakhin Temurah Keritot Meilah Tamid",
    "Seder Tahorot": "Niddah",
}
WHO = {"שטיינזלץ": "Modern Commentary on Talmud/Steinsaltz/{s}/Steinsaltz on {t}", "רש\"י": "Rishonim on Talmud/Rashi/{s}/Rashi on {t}"}


def clean(t):
    t = re.sub(r"<[^>]+>", "", t)
    return re.sub(r"\s+", " ", re.sub(r"[\u0591-\u05C7]", "", t)).strip()


def load(path, url):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            path.write_bytes(urllib.request.urlopen(url, timeout=60).read())
        except Exception as e:
            print(f"!! {path.name}: {e}")
            path.write_text('{"text": []}')
    return json.loads(path.read_text(encoding="utf8"))["text"]


def commentary(who, t):
    s = next(k for k, v in SEDER.items() if t.replace(" ", "_") in v.split())
    url = f"{BASE}/{urllib.parse.quote(WHO[who].format(s=s, t=t))}/Hebrew/merged.json"
    return load(SEF / "com" / f"{who}-{t}.json", url)


def flat(x):
    if isinstance(x, str):
        return clean(x)
    return " / ".join(filter(None, (flat(y) for y in x)))


def at(node, i, j):
    try:
        return flat(node[i][j])
    except IndexError:
        return ""


def stories(pid, needle):
    cur = None
    out = []
    for line in open(ROOT / "data" / "stories.txt", encoding="utf8"):
        line = line.rstrip("\n")
        if line.startswith("## "):
            cur = line[3:].strip()
        elif line.startswith("### ") and cur == pid and needle in line:
            out.append(line[4:].strip())
    return out


src = json.loads((ROOT / "data" / "sources.json").read_text(encoding="utf8"))
for title in stories(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else ""):
    print(f"\n######## {title}")
    for s in src[f"{sys.argv[2]}::{title}"]:
        m = re.search(r"/([A-Za-z_]+)\.(\d+)([ab])\.(\d+)(?:-(?:(\d+)([ab])\.)?(\d+))?$", s["url"])
        if s["cat"] != "בבלי" or not m:
            print(s["he"], "\n", s["text"])
            continue
        t, p, ab, a, p2, ab2, b = m.groups()
        t = t.replace("_", " ")
        text = json.load(open(SEF / "bavli" / f"{t}.json"))["text"]
        first = ((int(p) - 1) * 2 + (ab == "b"), int(a) - 1)
        last = ((int(p2) - 1) * 2 + (ab2 == "b"), int(b) - 1) if p2 else (first[0], int(b or a) - 1)
        allsegs = [(i, j) for i, amud in enumerate(text) for j in range(len(amud))]
        x, y = allsegs.index(first), allsegs.index(last)
        com = {w: commentary(w, t) for w in WHO}
        print(s["he"], f"({t})")
        for n in range(max(0, x - 2), min(len(allsegs), y + 3)):
            i, j = allsegs[n]
            mark = "" if x <= n <= y else " [הקשר]"
            st = at(com["שטיינזלץ"], i, j)
            print(f"-- {i // 2 + 1}{'ab'[i % 2]}.{j + 1}{mark}")
            print("ש:", st or clean(text[i][j]))
            r = at(com["רש\"י"], i, j)
            if r and not mark:
                print("רש\"י:", r)
