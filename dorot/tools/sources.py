"""Find story sources in the Sefaria export and copy the original text.

Reads data/stories.txt, finds each story's source by a key phrase in the book it names, and writes
data/sources.json: for every story, the exact reference, a Sefaria link and the original text.

The texts come from the public Sefaria export (https://storage.googleapis.com/sefaria-export/...),
downloaded into a local folder given as the first argument, laid out as:
  bavli/<Tractate>.json   (William Davidson Edition - Aramaic)
  yer/<Jerusalem Talmud Tractate>.json   (merged)
  mid/<Book>.json   (merged)
  zohar/Zohar.json   (Vocalized Zohar, Israel 2013); a source names the section, e.g. "Zohar Idra Zuta"

  python3 tools/sources.py /path/to/sefaria-folder
"""
import json
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
SEF = Path(sys.argv[1]) if len(sys.argv) > 1 else None

HE = {
    # Bavli
    "Berakhot": "ברכות", "Shabbat": "שבת", "Eruvin": "עירובין", "Pesachim": "פסחים", "Yoma": "יומא",
    "Sukkah": "סוכה", "Beitzah": "ביצה", "Rosh Hashanah": "ראש השנה", "Taanit": "תענית", "Megillah": "מגילה",
    "Moed Katan": "מועד קטן", "Chagigah": "חגיגה", "Yevamot": "יבמות", "Ketubot": "כתובות", "Nedarim": "נדרים",
    "Nazir": "נזיר", "Sotah": "סוטה", "Gittin": "גיטין", "Kiddushin": "קידושין", "Bava Kamma": "בבא קמא",
    "Bava Metzia": "בבא מציעא", "Bava Batra": "בבא בתרא", "Sanhedrin": "סנהדרין", "Makkot": "מכות",
    "Shevuot": "שבועות", "Avodah Zarah": "עבודה זרה", "Horayot": "הוריות", "Zevachim": "זבחים",
    "Menachot": "מנחות", "Chullin": "חולין", "Bekhorot": "בכורות", "Arakhin": "ערכין", "Temurah": "תמורה",
    "Keritot": "כריתות", "Meilah": "מעילה", "Tamid": "תמיד", "Niddah": "נדה",
    # Yerushalmi only
    "Peah": "פאה", "Demai": "דמאי", "Kilayim": "כלאים", "Sheviit": "שביעית", "Terumot": "תרומות",
    "Maasrot": "מעשרות", "Maaser Sheni": "מעשר שני", "Challah": "חלה", "Orlah": "ערלה", "Bikkurim": "ביכורים",
    "Shekalim": "שקלים",
    # Midrash
    "Avot DeRabbi Natan": "אבות דרבי נתן", "Bereshit Rabbah": "בראשית רבה", "Vayikra Rabbah": "ויקרא רבה",
    "Eikhah Rabbah": "איכה רבה", "Kohelet Rabbah": "קהלת רבה", "Midrash Mishlei": "מדרש משלי",
    "Shir HaShirim Rabbah": "שיר השירים רבה", "Pirkei Avot": "פרקי אבות", "Ruth Rabbah": "רות רבה",
    "Esther Rabbah": "אסתר רבה", "Midrash Tanchuma": "מדרש תנחומא", "Shemot Rabbah": "שמות רבה",
    "Devarim Rabbah": "דברים רבה", "Bamidbar Rabbah": "במדבר רבה",
    # Mishnah (kept with the midrash files; the badge says משנה)
    "Mishnah Eduyot": "משנה עדויות", "Mishnah Bikkurim": "משנה ביכורים", "Mishnah Berakhot": "משנה ברכות",
    "Mishnah Rosh Hashanah": "משנה ראש השנה", "Mishnah Avodah Zarah": "משנה עבודה זרה", "Mishnah Sukkah": "משנה סוכה",
}

HE.update({
    "Mekhilta DeRabbi Yishmael": "מכילתא דרבי ישמעאל", "Sifra": "ספרא", "Sifrei Devarim": "ספרי דברים",
    "Sifrei Bamidbar": "ספרי במדבר", "Pesikta DeRav Kahana": "פסיקתא דרב כהנא", "Midrash Tehillim": "מדרש תהלים",
    "Tanna DeBei Eliyahu Rabbah": "תנא דבי אליהו רבה", "Pirkei DeRabbi Eliezer": "פרקי דרבי אליעזר",
})
# Every tractate of the Mishnah, named as the Talmud tractates are.
for _t, _h in {**{k: v for k, v in HE.items() if " " not in v or k in ("Rosh Hashanah", "Moed Katan", "Bava Kamma", "Bava Metzia", "Bava Batra", "Avodah Zarah", "Maaser Sheni")},
               "Ta'anit": "תענית", "Middot": "מדות", "Kinnim": "קנים", "Kelim": "כלים", "Oholot": "אהלות", "Negaim": "נגעים",
               "Parah": "פרה", "Tahorot": "טהרות", "Mikvaot": "מקואות", "Makhshirin": "מכשירין", "Zavim": "זבים",
               "Tevul Yom": "טבול יום", "Yadayim": "ידים", "Oktzin": "עוקצין", "Eduyot": "עדויות"}.items():
    HE.setdefault("Mishnah " + _t, "משנה " + _h)


ZOHAR_HE = {
    "Introduction": "הקדמה", "Bereshit": "בראשית", "Noach": "נח", "Lech Lecha": "לך לך", "Vayera": "וירא",
    "Chayei Sara": "חיי שרה", "Toldot": "תולדות", "Vayetzei": "ויצא", "Vayishlach": "וישלח", "Vayeshev": "וישב",
    "Miketz": "מקץ", "Vayigash": "ויגש", "Vayechi": "ויחי", "Shemot": "שמות", "Vaera": "וארא", "Bo": "בא",
    "Beshalach": "בשלח", "Yitro": "יתרו", "Mishpatim": "משפטים", "Terumah": "תרומה", "Tetzaveh": "תצוה",
    "Ki Tisa": "כי תשא", "Vayakhel": "ויקהל", "Pekudei": "פקודי", "Vayikra": "ויקרא", "Tzav": "צו",
    "Achrei Mot": "אחרי מות", "Kedoshim": "קדושים", "Emor": "אמור", "Behar": "בהר", "Bamidbar": "במדבר",
    "Nasso": "נשא", "Idra Rabba": "האדרא רבא", "Beha'alotcha": "בהעלותך", "Sh'lach": "שלח לך", "Korach": "קרח",
    "Chukat": "חקת", "Balak": "בלק", "Pinchas": "פנחס", "Vaetchanan": "ואתחנן", "Ha'Azinu": "האזינו",
    "Idra Zuta": "האדרא זוטא", "Shmini": "שמיני", "Tazria": "תזריע", "Metzora": "מצורע", "Bechukotai": "בחוקותי",
    "Matot": "מטות", "Eikev": "עקב", "Shoftim": "שופטים", "Ki Teitzei": "כי תצא", "Vayeilech": "וילך",
    "Sifra DiTzniuta": "ספרא דצניעותא",
}


def clean(t):
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"\s+", " ", t)
    return t.strip()


def plain(t):
    """Original text with its punctuation but without nikud or cantillation."""
    t = clean(t)
    t = t.replace("\u05BE", " ").replace("\u05C3", ":")
    t = re.sub(r"[\u0591-\u05C7]", "", t)
    return re.sub(r" +([,.:;?!])", r"\1", re.sub(r"\s+", " ", t)).strip()


# The card badge: the kind of book a source comes from.
CAT = {"Bavli": "בבלי", "Yerushalmi": "ירושלמי", "Zohar": "זוהר"}
MID_CAT = {"Pirkei Avot": "משנה", "Mekhilta DeRabbi Yishmael": "מדרש הלכה", "Sifra": "מדרש הלכה",
           "Sifrei Devarim": "מדרש הלכה", "Sifrei Bamidbar": "מדרש הלכה", "Avot DeRabbi Natan": "אבות דרבי נתן", "Midrash Tanchuma": "תנחומא",
           "Midrash Mishlei": "מדרש משלי"}


def category(kind, title):
    if kind in CAT:
        return CAT[kind]
    if title in MID_CAT:
        return MID_CAT[title]
    if title.startswith("Mishnah "):
        return "משנה"
    if title.endswith("Rabbah"):
        return "מדרש רבה"
    return HE.get(title, "מדרש")


def norm(t):
    t = clean(t)
    t = re.sub(r"[\u0591-\u05C7]", "", t)  # nikud and cantillation
    t = re.sub(r"[^\u05D0-\u05EA ]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def flatten(node, path=()):
    """Yield (path, text) for every segment of a nested Sefaria text."""
    if isinstance(node, str):
        if node.strip():
            yield path, node
    elif isinstance(node, list):
        for i, x in enumerate(node):
            yield from flatten(x, path + (i,))
    elif isinstance(node, dict):
        for k, x in node.items():
            yield from flatten(x, path + (k,))


_cache = {}


def segments(kind, title):
    key = (kind, title)
    if key not in _cache:
        if kind == "Zohar":
            if "zohar" not in _cache:
                _cache["zohar"] = json.load(open(SEF / "zohar" / "Zohar.json"))["text"]
            data = _cache["zohar"][title]
            _cache[key] = list(flatten(data))
            return _cache[key]
        folder = {"Bavli": "bavli", "Yerushalmi": "yer", "Midrash": "mid"}[kind]
        fname = ("Jerusalem Talmud " + title) if kind == "Yerushalmi" else title
        data = json.load(open(SEF / folder / f"{fname}.json"))["text"]
        _cache[key] = list(flatten(data))
    return _cache[key]


def punctuated(kind, title):
    """Path -> text of the punctuated (vocalized) edition, where one is downloaded with the same layout."""
    key = ("p", kind, title)
    if key not in _cache:
        f = SEF / "bavli_p" / f"{title}.json"
        _cache[key] = dict(flatten(json.load(open(f))["text"])) if kind == "Bavli" and f.exists() else {}
    return _cache[key]


# Section names of the books that are laid out by name (Sifra, Mekhilta).
PART_HE = {
    "Baraita DeRabbi Yishmael": "ברייתא דרבי ישמעאל", "Vayikra Dibbura DeNedavah": "ויקרא דבורא דנדבה",
    "Vayikra Dibbura DeChovah": "ויקרא דבורא דחובה", "Tzav": "צו", "Shemini": "שמיני",
    "Tazria Parashat Yoledet": "תזריע פרשת יולדת", "Tazria Parashat Negaim": "תזריע פרשת נגעים", "Metzora": "מצורע",
    "Metzora Parashat Zavim": "מצורע פרשת זבים", "Acharei Mot": "אחרי מות", "Kedoshim": "קדושים", "Emor": "אמור",
    "Behar": "בהר", "Bechukotai": "בחוקותי",
    "Tractate Pischa": "מסכתא דפסחא", "Tractate Vayehi Beshalach": "מסכתא דויהי בשלח", "Tractate Shirah": "מסכתא דשירה",
    "Tractate Vayassa": "מסכתא דויסע", "Tractate Amalek": "מסכתא דעמלק", "Tractate Bachodesh": "מסכתא דבחודש",
    "Tractate Nezikin": "מסכתא דנזיקין", "Tractate Kaspa": "מסכתא דכספא", "Tractate Shabbata": "מסכתא דשבתא",
}


def part_he(k):
    w = k.split(" ")
    if len(w) == 2 and w[1].isdigit() and w[0] in ("Chapter", "Section"):
        return ("פרק " if w[0] == "Chapter" else "פרשה ") + gem(int(w[1]))
    return PART_HE.get(k, k)


def amud(i):
    return f"{i // 2 + 1}{'ab'[i % 2]}"


def address(kind, path):
    """Human (Hebrew) and Sefaria forms of a segment path."""
    if kind == "Bavli":
        a, s = path[0], path[1] + 1
        return amud(a), s
    nums = [p + 1 for p in path if isinstance(p, int)]
    return ".".join(map(str, nums[:-1])) or "1", nums[-1]


HEB_NUM = "אבגדהוזחטיכלמנסעפצקר"


def gem(n):
    """A number in Hebrew letters (1–499), for chapter and page numbers."""
    out = ""
    for v, ch in ((400, "ת"), (300, "ש"), (200, "ר"), (100, "ק")):
        while n >= v:
            out += ch
            n -= v
    if n == 15:
        return out + "טו"
    if n == 16:
        return out + "טז"
    tens = "יכלמנסעפצ"
    if n >= 10:
        out += tens[n // 10 - 1]
        n %= 10
    if n:
        out += "אבגדהוזחט"[n - 1]
    return out


MAX = 2400


def window(body, want, ratio=None):
    """Very long passages (a whole midrash chapter) are cut to the part around the key phrase.
    ratio: where the phrase sits (0–1) if it cannot be found by its letters (spelling differs)."""
    if len(body) <= MAX:
        return body
    # Map positions in the normalized text back to the original.
    plain, idx = [], []
    for i, ch in enumerate(body):
        if "\u0591" <= ch <= "\u05C7":
            continue
        plain.append(ch if "\u05D0" <= ch <= "\u05EA" else " ")
        idx.append(i)
    pat = " +".join(re.escape(w) for w in want.split(" "))
    m = re.search(pat, "".join(plain))
    start = idx[m.start()] if m else (int(len(body) * ratio) if ratio else 0)
    if start:
        # Back up to the start of the sentence the phrase is in.
        cut = max(body.rfind(c, max(0, start - 300), start) for c in (". ", ": ", ", מעשה", "״ "))
        start = cut + 2 if cut > 0 else start
    end = start + MAX
    if end < len(body):
        end = body.rfind(" ", start, end)
    return ("… " if start else "") + body[start:end].strip() + (" …" if end < len(body) else "")


def from_phrase(body, want):
    """The body from the start of the sentence that holds the phrase; "…" when something is cut."""
    plain_, idx = [], []
    for i, ch in enumerate(body):
        if "\u0591" <= ch <= "\u05C7":
            continue
        plain_.append(ch if "\u05D0" <= ch <= "\u05EA" else " ")
        idx.append(i)
    m = re.search(" +".join(re.escape(w) for w in want.split(" ")), "".join(plain_))
    if not m:
        return body
    at = idx[m.start()]
    cut = max(body.rfind(c, 0, at) for c in (". ", ": ", "? ", "! ", "׃ "))
    at = cut + 2 if cut >= 0 and at - cut < 400 else at
    return ("… " if at > 0 else "") + body[at:].strip()


def to_phrase(body, want):
    """The body up to the end of the sentence that holds the phrase; "…" when something is cut."""
    plain_, idx = [], []
    for i, ch in enumerate(body):
        if "\u0591" <= ch <= "\u05C7":
            continue
        plain_.append(ch if "\u05D0" <= ch <= "\u05EA" else " ")
        idx.append(i)
    m = None
    for m in re.finditer(" +".join(re.escape(w) for w in want.split(" ")), "".join(plain_)):
        pass
    if not m:
        return None
    at = idx[m.end() - 1] + 1
    ends = [body.find(c, at) for c in (". ", "? ", "! ", ": ", "׃ ")]
    ends = [e for e in ends if e >= 0]
    if not ends:
        return body
    e = min(ends) + 1
    rest = body[e:].strip()
    return body[:e].strip() + (" …" if rest else "")


def locate(kind, title, phrase, count, start=None, end=None):
    """start: where the story begins, when that is before the key phrase (in the same segment or up to
    eight segments before it). The passage then runs from the sentence with those words."""
    segs = segments(kind, title)
    want = norm(phrase)
    for i, (path, text) in enumerate(segs):
        if want in norm(text):
            pun = punctuated(kind, title)
            text_of = lambda seg: plain(pun.get(seg[0]) or seg[1])
            j = i
            if start:
                w0 = norm(start)
                j = next((k for k in range(i, max(-1, i - 13), -1) if w0 in norm(segs[k][1]) or w0 in norm(text_of(segs[k]))), None)
                if j is None:
                    return None
            chunk = segs[j : i + count]
            raw = " ".join(clean(t) for _, t in chunk)
            body = " ".join(text_of(seg) for seg in chunk)
            if end:
                cut = to_phrase(body, norm(end))
                if cut is None:
                    return None
                body = cut
            if start:
                body = from_phrase(body, norm(start))
                if not end and len(body) > MAX + 1200:
                    body = body[: body.rfind(" ", 0, MAX + 1200)] + " …"
            elif end:
                body = from_phrase(body, want)
            else:
                pos = norm(raw).find(want)
                body = window(body, want, pos / max(1, len(norm(raw))))
            first, last = chunk[0][0], chunk[-1][0]
            p1, s1 = address(kind, first)
            p2, s2 = address(kind, last)
            if kind == "Bavli":
                he_page = f"{gem(int(p1[:-1]))}{'.' if p1[-1] == 'a' else ':'}"
                he = f"{HE[title]} {he_page}"
                sef = f"{title}.{p1}.{s1}" + (f"-{s2}" if p1 == p2 and s2 != s1 else (f"-{p2}.{s2}" if p1 != p2 else ""))
            elif kind == "Yerushalmi":
                ch = p1.split(".")
                he = f"ירושלמי {HE.get(title, title)} " + ", ".join(gem(int(x)) for x in ch)
                sef = f"Jerusalem Talmud {title}.{p1}.{s1}" + (f"-{s2}" if p1 == p2 and s2 != s1 else "")
            elif kind == "Zohar":
                ch = p1.split(".")
                he = f"זוהר, {ZOHAR_HE.get(title, title)} " + ", ".join(gem(int(x)) for x in ch + [str(s1)])
                sef = f"Zohar, {title}.{p1}.{s1}" + (f"-{s2}" if p1 == p2 and s2 != s1 else "")
            elif any(isinstance(x, str) for x in first):
                names = [x for x in first if isinstance(x, str) and x]
                nums = [x + 1 for x in first if isinstance(x, int)]
                he = f"{HE.get(title, title)}, " + " ".join(part_he(k) for k in names) + (", " if nums else "") + ", ".join(gem(n) for n in nums)
                sef = ", ".join([title] + names) + "." + ".".join(map(str, nums))
            else:
                ch = p1.split(".")
                he = f"{HE.get(title, title)} " + ", ".join(gem(int(x)) for x in ch + [str(s1)])
                sef = f"{title}.{p1}.{s1}" + (f"-{s2}" if p1 == p2 and s2 != s1 else "")
            return {"he": he, "cat": category(kind, title), "url": "https://www.sefaria.org.il/" + sef.replace(" ", "_"), "text": body}
    return None


def parse_stories(path):
    """## person_id / ### title / מקור: Kind Title | phrase | count / body lines."""
    stories, cur, pid = [], None, None
    for raw in open(path, encoding="utf8"):
        line = raw.rstrip("\n")
        if line.startswith("#!") or (not line.strip() and cur is None):
            continue
        if line.startswith("## "):
            pid = line[3:].strip()
            cur = None
        elif line.startswith("### "):
            cur = {"person": pid, "title": line[4:].strip(), "src": [], "body": []}
            stories.append(cur)
        elif line.startswith("מקור:"):
            parts = [x.strip() for x in line[5:].split("|")]
            kind, _, title = parts[0].partition(" ")
            start = next((x[6:].strip() for x in parts[3:] if x.startswith("מתחיל:")), None)
            end = next((x[3:].strip() for x in parts[3:] if x.startswith("עד:")), None)
            cur["src"].append((kind, title, parts[1], int(parts[2]) if len(parts) > 2 and parts[2] else 1, start, end))
        elif cur is not None:
            cur["body"].append(line)
    return stories


def parse_quotes(path):
    """## person_id / > quote / מקור: Kind Title | phrase | count / = plain explanation (optional)."""
    quotes, cur, pid, about = [], None, None, False
    if not path.exists():
        return quotes
    for raw in open(path, encoding="utf8"):
        line = raw.rstrip("\n")
        if line.startswith("#!") or not line.strip():
            continue
        if line.startswith("## "):
            pid = line[3:].strip(); cur = None; about = False
        elif line.startswith("### "):
            about = line[4:].strip().startswith("נאמר"); cur = None
        elif line.startswith("> "):
            cur = {"person": pid, "text": line[2:].strip(), "src": [], "note": "", "about": about}
            quotes.append(cur)
        elif line.startswith("מקור:") and cur:
            parts = [x.strip() for x in line[5:].split("|")]
            kind, _, title = parts[0].partition(" ")
            start = next((x[6:].strip() for x in parts[3:] if x.startswith("מתחיל:")), None)
            cur["src"].append((kind, title, parts[1], int(parts[2]) if len(parts) > 2 and parts[2] else 1, start))
        elif line.startswith("= ") and cur:
            cur["note"] = line[2:].strip()
    return quotes


def parse_powers(path):
    """The empire articles: "## key", "- year | event", "מקור: Kind Title | phrase | count" after an event."""
    out, key, n = [], None, 0
    if not path.exists():
        return out
    for raw in open(path, encoding="utf8"):
        line = raw.rstrip("\n")
        if line.startswith("## "):
            key, n = line[3:].strip(), 0
        elif line.startswith("- ") and key:
            n += 1
        elif line.startswith("מקור:") and key and n:
            parts = [x.strip() for x in line[5:].split("|")]
            kind, _, title = parts[0].partition(" ")
            out.append((f"{key}::{n - 1}", (kind, title, parts[1], int(parts[2]) if len(parts) > 2 else 1)))
    return out


def quote_key(q):
    return q["person"] + "::" + ("said::" if q.get("about") else "") + re.sub(r"\s*\{\{.*?\}\}", "", q["text"])[:40]


def main():
    qout, qmiss = {}, []
    for q in parse_quotes(ROOT / "data" / "quotes.txt"):
        found = [r for r in (locate(*s) for s in q["src"]) if r]
        for r in found:
            r.pop("text", None)
        if not found:
            qmiss.append(quote_key(q))
        qout[quote_key(q)] = found
    json.dump(qout, open(ROOT / "data" / "quote-sources.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(f"quotes: {len(qout)}, without source: {len(qmiss)}")
    for m in qmiss:
        print("QUOTE NOT FOUND:", m)
    # journeys: pid|place|Kind Title | phrase | count|note
    vout, vmiss = [], []
    for line in open(ROOT / "data" / "visits.txt", encoding="utf8"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = [x.strip() for x in line.split("|")]
        pid, place, kt, phrase, count, note = parts[0], parts[1], parts[2], parts[3], int(parts[4] or 1), parts[5]
        kind, title = kt.split(" ", 1)
        r = locate(kind, title, phrase, count)
        if r:
            r.pop("text", None)
            vout.append({"pid": pid, "place": place, "note": note, "src": [r]})
        else:
            vmiss.append(line)
    json.dump(vout, open(ROOT / "data" / "visit-sources.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(f"journeys: {len(vout)}, without source: {len(vmiss)}")
    for m in vmiss:
        print("JOURNEY NOT FOUND:", m)
    pout, pmiss = {}, []
    for key, src in parse_powers(ROOT / "data" / "powers.txt"):
        r = locate(*src)
        if r:
            r.pop("text", None)
            pout.setdefault(key, []).append(r)
        else:
            pmiss.append(f"{key}: {src}")
    json.dump(pout, open(ROOT / "data" / "power-sources.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(f"empire events with a source: {len(pout)}, not found: {len(pmiss)}")
    for m in pmiss:
        print("EVENT NOT FOUND:", m)
    stories = parse_stories(ROOT / "data" / "stories.txt")
    out, missing = {}, []
    for st in stories:
        key = f"{st['person']}::{st['title']}"
        found = []
        for kind, title, phrase, count, start, end in st["src"]:
            r = locate(kind, title, phrase, count, start, end)
            if r:
                found.append(r)
            else:
                missing.append(f"{key}: {kind} {title} | {phrase}")
        out[key] = found
    json.dump(out, open(ROOT / "data" / "sources.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(f"stories: {len(stories)}, sources found: {sum(len(v) for v in out.values())}")
    for m in missing:
        print("NOT FOUND:", m)


if __name__ == "__main__":
    main()
