"""Find parallel tellings of a story, to cite as "ראה עוד". python3 -I tools/parallels.py <sefaria-folder> word1 word2 ...

Prints every segment (Bavli, Yerushalmi, Midrash, Mishnah) that holds all the words (no nikud; | means "either").
Read the hit before citing it: a shared phrase is not always the same story.
"""
import os, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import sources as S

S.SEF = Path(sys.argv[1])
words = [[S.norm(w) for w in a.split("|")] for a in sys.argv[2:]]
corpus = ([("Bavli", f[:-5]) for f in sorted(os.listdir(S.SEF / "bavli"))]
          + [("Yerushalmi", f[len("Jerusalem Talmud "):-5]) for f in sorted(os.listdir(S.SEF / "yer"))]
          + [("Midrash", f[:-5]) for f in sorted(os.listdir(S.SEF / "mid"))])
for kind, title in corpus:
    for path, text in S.segments(kind, title):
        n = S.norm(text)
        if all(any(w in n for w in alts) for alts in words):
            p, s = S.address(kind, path)
            i = n.find(words[0][0]) if words[0][0] in n else 0
            he = S.HE.get(title, title)
            nums = ", ".join(S.gem(int(x)) for x in p.split(".")) if kind != "Bavli" else p
            pre = {"Yerushalmi": "ירושלמי ", "Bavli": "בבלי "}.get(kind, "")
            ref = ("Jerusalem_Talmud_" if kind == "Yerushalmi" else "") + f"{title}.{p}.{s}".replace(" ", "_")
            print(f"{pre}{he} {nums} | {ref} || {n[max(0, i - 80):i + 160]}")
