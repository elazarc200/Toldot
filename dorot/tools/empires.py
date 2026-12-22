#!/usr/bin/env python3
"""Who ruled where, generation by generation, for the big map.

Usage: python3 -I tools/empires.py <dir with historical-basemaps geojson> <dir with Natural Earth geojson>
Reads world_<year>.geojson from aourednik/historical-basemaps (GPL-3.0 data, simplified here),
keeps the part inside the "all" map frame, groups states into the powers that matter for the
story (Rome, the Ptolemies, the Seleucids, Parthia, the Sasanians, Judea...), and writes
site/empires.js. Judea's own borders, which the source draws only for some years, are drawn
by hand below from the standard historical atlases.
"""
import json, math, sys
from pathlib import Path
from shapely.geometry import shape, box, Polygon
from shapely.ops import unary_union, linemerge

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])
NE = Path(sys.argv[2])
LO0, LO1, LA0, LA1, WIDTH = -10.5, 78.0, 22.0, 56.5, 3300  # the "all" frame of tools/mapgeo.py
KX = math.cos(math.radians((LA0 + LA1) / 2))
S = WIDTH / ((LO1 - LO0) * KX)
FRAME = box(LO0, LA0, LO1, LA1)

# The source's borders are drawn freehand and spill into the sea; every power is cut to the land of the base
# map (the page clips them to its land path); here the land is used to place each label on land.
_TOL = (LO1 - LO0) / WIDTH * 0.8
LAND = unary_union([shape(f["geometry"]).intersection(FRAME) for f in json.load(open(NE / "ne_10m_land.geojson"))["features"]
                    if shape(f["geometry"]).intersects(FRAME)]).simplify(_TOL, preserve_topology=True).buffer(0)


def _euphrates():
    """The Euphrates from Armenia to the Gulf (Natural Earth), north to south: the Roman-Parthian border."""
    fs = json.load(open(NE / "ne_10m_rivers_lake_centerlines.geojson"))["features"]
    m = linemerge(unary_union([shape(f["geometry"]) for f in fs if f["properties"].get("name") in ("Euphrates", "Firat", "Al Furat")]))
    parts = list(m.geoms) if hasattr(m, "geoms") else [m]
    # chain the pieces from the source (northmost start) downstream
    out, cur = [], max(parts, key=lambda g: g.coords[0][1])
    while cur is not None:
        cs = list(cur.coords)
        out += cs if not out else cs[1:]
        parts.remove(cur)
        end = cs[-1]
        nxt = [g for g in parts if abs(g.coords[0][0] - end[0]) < 0.01 and abs(g.coords[0][1] - end[1]) < 0.01 and len(g.coords) > 4]
        cur = max(nxt, key=lambda g: len(g.coords)) if nxt else None
    return out + [(48.0, 30.4), (48.6, 29.9)]  # the Shatt al-Arab to the Gulf


EUPH = _euphrates()
GROW = 0.45  # degrees a power may grow outwards to meet the coast

# source name -> power
POWER = {
    "Ptolemaic Kingdom": "ptolemaic", "Seleucid Kingdom": "seleucid",
    "Roman Republic": "rome", "Rome": "rome", "Roman Empire": "rome", "Rome (Diocletianus)": "rome",
    "Rome (Galerius)": "rome", "Rome (Maximian)": "rome", "Western Roman Empire": "rome",
    "Eastern Roman Empire": "byzantium", "Parthian Empire": "parthia", "Persia": "sasanian",
    "Sasanian Empire": "sasanian", "Judea": "judea",
    "Kingdom of Antigonus": "other", "Kingdom of Kassander": "other", "Kingdom of Lysimachus": "other",
    "Macedon and Hellenic League": "other", "Nabatean Kingdom": "other", "Armenia": "other",
    "Carthaginian Empire": "other", "Carthage": "other", "Pergamon": "other", "Bithynia": "other",
    "Cappadocia": "other", "Atropatene": "other", "Greek city-states": "other",
    "Rome (Constantinus)": "rome", "Parthia": "parthia",
    "Suren Kingdom": "other", "Kushan Empire": "other", "Bactria": "other", "Scythians": "other", "Sarmates": "other",
    "Celts": "other", "Dacia": "other", "Dacians": "other", "Numidia": "other", "Mauretania": "other",
    "Hunnic Empire": "other", "Alans": "other", "Ostrogoths": "other", "Visigoths": "other", "Franks": "other",
    "Vandals": "other", "Kingdom of Syphax": "other", "Bosporan Kingdom": "other",
}
# the source keeps the name "Parthian Empire" for 300 CE; by then the Sasanians ruled (from 224)
RENAME = {"300": {"parthia": "sasanian"}, "500": {"rome": "other"}}  # by 500 the West had fallen (476); what the source keeps is the domain of Soissons
# Hebrew labels (shown on the map) for the "other" states worth naming
OTHER_HE = {"Nabatean Kingdom": "הנבטים", "Armenia": "ארמניה",
            "Macedon and Hellenic League": "מוקדון", "Carthaginian Empire": "קרתגו", "Carthage": "קרתגו",
            "Pergamon": "פרגמון", "Suren Kingdom": "ממלכת סורן", "Kushan Empire": "הכושאנים", "Bactria": "בקטריה",
            "Scythians": "הסקיתים", "Sarmates": "הסרמטים", "Celts": "הקלטים", "Dacia": "דאקיה", "Dacians": "דאקיה",
            "Numidia": "נומידיה", "Hunnic Empire": "ההונים", "Ostrogoths": "האוסטרוגותים", "Visigoths": "הוויזיגותים",
            "Franks": "הפרנקים", "Vandals": "הוונדלים"}

# Judea, drawn by hand (lon, lat). Small temple state; Hasmonean kingdom at its height (Alexander Yannai).
# Yehud of the Persian and Ptolemaic period: the hills around Jerusalem, from Mizpah and Jericho to Beth-Zur and En-Gedi
JUDEA_SMALL = [(34.95, 31.95), (35.15, 32.0), (35.45, 31.95), (35.52, 31.75), (35.42, 31.45), (35.1, 31.5), (34.95, 31.7)]
# Simon's state, about 140 BCE: Judea with Lydda, Gezer and the port of Jaffa
HASMONEAN_EARLY = [(34.74, 32.06), (34.95, 32.15), (35.2, 32.1), (35.5, 32.05), (35.55, 31.75), (35.45, 31.45),
                   (35.1, 31.45), (34.85, 31.6), (34.7, 31.85)]
# Alexander Yannai at his height (about 80 BCE): the coast from Raphia to Carmel, Samaria, Galilee, the Golan,
# Gilead and Perea, Moab's edge and Idumea
HASMONEAN = [(34.25, 31.3), (34.45, 31.55), (34.65, 31.8), (34.78, 32.15), (34.9, 32.55), (35.0, 32.8), (35.15, 32.8),
             (35.2, 33.0), (35.35, 33.15), (35.6, 33.25), (35.85, 33.15), (36.05, 32.8), (35.95, 32.35), (35.95, 31.85),
             (35.8, 31.4), (35.6, 31.05), (35.2, 30.95), (34.8, 31.05), (34.5, 31.2)]
# Herod's kingdom (37-4 BCE): the coast from Gaza to Caesarea and Dor (not Ascalon or Ptolemais), Samaria, Galilee,
# the Golan, Batanea, Trachonitis and Auranitis, Perea east of the Jordan, Idumea
HEROD = [(34.42, 31.47), (34.6, 31.72), (34.75, 32.05), (34.85, 32.4), (34.9, 32.65), (35.0, 32.75), (35.12, 32.75),
         (35.2, 32.95), (35.28, 33.1), (35.55, 33.27), (35.8, 33.35), (36.2, 33.45), (36.7, 33.15), (36.75, 32.7),
         (36.3, 32.55), (35.95, 32.62), (35.75, 32.45), (35.85, 32.1), (35.8, 31.75), (35.62, 31.5), (35.55, 31.2),
         (35.3, 31.0), (35.0, 31.0), (34.75, 31.2), (34.5, 31.25)]

# Corrections to the source: after Ipsus (301 BCE) Coele-Syria (the Land of Israel, Phoenicia and southern
# Syria) was Ptolemaic and northern Syria Seleucid; after Panium (200 BCE) Coele-Syria was Seleucid.
AREAS = {
    "coele": box(34.25, 30.6, 37.5, 34.8),
    # 300 BCE, out of Antigonus' kingdom: south of the Eleutherus river (about 34.8°N) to Ptolemy, the rest of
    # Syria up to the Amanus and the Taurus (about 37°N) to Seleucus. The outer lines are the source's own.
    # Ptolemaic Coele-Syria: the coast and the hills to the edge of the desert (Hauran, Damascus, Gilead, Moab)
    "coele301": Polygon([(30.0, 28.0), (35.4, 28.0), (35.6, 29.5), (36.0, 30.4), (36.4, 31.5), (36.6, 32.4), (36.9, 33.2),
                         (37.0, 34.0), (36.8, 34.8), (30.0, 34.8)]),
    # the rest of Antigonus' Syria, desert included, south of the Amanus and the Taurus: Seleucid
    "nsyria301": Polygon([(30.0, 28.0), (46.0, 28.0), (46.0, 37.4), (38.0, 37.6), (36.6, 37.1), (36.0, 36.9), (30.0, 36.9)]),
    # Mesopotamia east of the Euphrates (the river itself is the line): Parthian before Trajan's war (116-117)
    # and again after it
    "mesop": Polygon(EUPH + [(50.0, 29.5), (50.0, 39.5), (38.6, 39.5)]).buffer(0),
    # the north Arabian desert west of the lower Euphrates: never Roman (the source keeps Trajan's line to the Gulf)
    "arabdesert": Polygon([(38.8, 34.3)] + [c for c in EUPH if c[1] < 34.4] + [(48.6, 29.6), (48.0, 26.5), (38.8, 26.5)]).buffer(0),
    # everything east of the Euphrates (Mesopotamia, Iran and beyond)
    "east": Polygon(EUPH + [(48.6, 29.6), (48.6, 20.0), (90.0, 20.0), (90.0, 45.0), (38.6, 45.0)]).buffer(0),
    # Babylonia and southern Mesopotamia: Parthian even after Severus took the north (Osroene, Nisibis, Singara) in 198
    "smesop": Polygon([c for c in EUPH if c[1] < 35.0] + [(50.0, 29.5), (50.0, 36.6), (45.5, 36.5), (43.3, 36.0), (42.0, 35.4)]).buffer(0),
}

# One snapshot per stretch of generations. rows: the generations (D.rows) it covers.
SNAPS = [
    # 300 BCE: the source still draws Antigonus' kingdom (he fell at Ipsus, 301). After Ipsus the Land of
    # Israel was Ptolemaic and northern Syria Seleucid; the rest of his kingdom (Asia Minor) is left unnamed.
    {"key": "s300", "file": "bc300", "rows": [0], "moves": [("coele301", "Kingdom of Antigonus", "ptolemaic"), ("nsyria301", "Kingdom of Antigonus", "seleucid")], "year": "כ־300 לפנה״ס", "judea": ("small", "ptolemaic"),
     "text": "אחרי מות אלכסנדר (323 לפנה״ס) מתחלקת האימפריה בין יורשיו. אחרי קרב איפסוס (301) ארץ ישראל נופלת בחלקו של תלמי, ובית תלמי שולט בה מאלכסנדריה כמאה שנה; סלווקוס מקבל את סוריה ואת בבל. יהודה היא מדינת מקדש קטנה בהנהגת הכהן הגדול."},
    {"key": "s250", "file": "bc200", "rows": [1], "year": "המאה ה־3 לפנה״ס", "judea": ("small", "ptolemaic"),
     "text": "בית תלמי ובית סלווקוס נלחמים שוב ושוב על סוריה ועל ארץ ישראל (\"מלחמות סוריה\"). יהודה, תחת התלמיים, משלמת מס דרך משפחת טוביה. בסוף התקופה, בקרב פניון (200 לפנה״ס), אנטיוכוס השלישי כובש את הארץ."},
    {"key": "s160", "file": "bc200", "rows": [2], "moves": [("coele", "ptolemaic", "seleucid")], "move2": "seleucid", "year": "כ־170–140 לפנה״ס", "judea": ("early", "judea"),
     "move": "judea",
     "text": "מאז קרב פניון (200 לפנה״ס) הארץ בידי בית סלווקוס. גזירות אנטיוכוס הרביעי (167 לפנה״ס) מעוררות את מרד החשמונאים. המקדש מטוהר (164), ובשנת 142 לפנה״ס יהודה משתחררת מעול הסלווקים."},
    {"key": "s100", "file": "bc100", "rows": [3, 4], "moves": [("coele", "ptolemaic", "seleucid"), ("east", "seleucid", "parthia")], "year": "כ־140–60 לפנה״ס", "judea": ("hasmonean", "judea"),
     "move": "judea",
     "text": "ממלכת החשמונאים מתרחבת: יוחנן הורקנוס כובש את אדום ואת השומרון, ואלכסנדר ינאי מגיע עד הגולן ועד חוף הים. ממלכת הסלווקים מתפוררת, ורומא מתקרבת מן המערב."},
    {"key": "s40", "file": "bc1", "rows": [5, 6], "year": "63 לפנה״ס עד ראשית הספירה", "judea": ("herod", "judea"),
     "move": "rome",
     "text": "פומפיוס כובש את ירושלים (63 לפנה״ס), ויהודה נעשית חסות רומית. הפרתים פולשים לארץ (40 לפנה״ס) ונהדפים; הורדוס מולך בחסות רומא (37–4 לפנה״ס). הפרת הוא הגבול בין רומא לפרתיה, ויהודי בבל חיים תחת הפרתים."},
    {"key": "s100c", "file": "100", "rows": [7, 8, 9], "moves": [("mesop", "rome", "parthia"), ("arabdesert", "rome", "none")], "year": "כ־10–135", "move": "rome",
     "text": "יהודה פרובינקיה רומית. המרד הגדול וחורבן הבית (70), מרד התפוצות (115–117) ומרד בר כוכבא (132–135). בבבל שולטים הפרתים, וראש הגולה מנהיג את היהודים."},
    {"key": "s200c", "file": "200", "rows": [10, 11, 12], "moves": [("smesop", "rome", "parthia"), ("arabdesert", "rome", "none")], "year": "135–220",
     "text": "רומא בשיא כוחה, ובימי בית סוורוס נוחה ליהודים; רבי יהודה הנשיא חותם את המשנה. ספטימיוס סוורוס כובש את צפון מסופוטמיה מידי הפרתים (198)."},
    {"key": "s300c", "file": "300", "rows": [13, 14, 15, 16], "moves": [("arabdesert", "rome", "none")], "year": "220–350", "move": "sasanian",
     "text": "ארדשיר הראשון מפיל את הפרתים ומייסד את הממלכה הסאסאנית (224). שבור הראשון נלחם ברומא ומחריב את נהרדעא (259). ברומא: משבר המאה השלישית, ואחריו קונסטנטינוס מכיר בנצרות (313)."},
    {"key": "s400c", "file": "400", "rows": [17, 18, 19], "year": "350–460", "move": "byzantium",
     "text": "האימפריה הרומית נחלקת (395), והמזרח – ביזנטיון – נוצרי. הנשיאות בארץ ישראל מתבטלת (כ־425), והתלמוד הירושלמי נחתם. בבבל ממשיכות הישיבות תחת השלטון הסאסאני."},
    {"key": "s500c", "file": "500", "rows": [20], "year": "460–500",
     "text": "המערב הרומי נופל (476). פירוז, מלך פרס, רודף את יהודי בבל, וראש הגולה הונא בר מר זוטרא מוצא להורג (470). רבינא ורב אשי חותמים את התלמוד הבבלי."},
]


def xy(lon, lat):
    return ((lon - LO0) * KX * S, (LA1 - lat) * S)


def path(g):
    out = []

    def ring(cs):
        pts = [xy(*c[:2]) for c in cs]
        if len(pts) > 2:
            out.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")

    def walk(g):
        if g.is_empty:
            return
        if g.geom_type == "Polygon":
            ring(g.exterior.coords)
            for i in g.interiors:
                ring(i.coords)
        elif hasattr(g, "geoms"):
            for x in g.geoms:
                walk(x)

    walk(g)
    return "".join(out)


def label_at(g):
    """A point well inside the biggest piece of g (not on its edge)."""
    parts = list(g.geoms) if hasattr(g, "geoms") else [g]
    big = max((p for p in parts if p.geom_type == "Polygon"), key=lambda p: p.area)
    # shrink inwards until the remaining piece is small, then take its centre
    inner = big
    for d in (0.8, 0.5, 0.3, 0.15):
        b = big.buffer(-d)
        if not b.is_empty and b.area > big.area * 0.05:
            inner = b
            break
    pt = inner.representative_point()
    return [round(v, 1) for v in xy(pt.x, pt.y)], big.area


out = {"w": WIDTH, "h": round((LA1 - LA0) * S), "snaps": []}
for sn in SNAPS:
    feats = json.load(open(SRC / f"world_{sn['file']}.geojson"))["features"]
    items = []  # [source name, power, geometry]
    for f in feats:
        name = f["properties"].get("NAME")
        if name not in POWER or not f["geometry"]:
            continue
        g = shape(f["geometry"]).buffer(0)
        if not g.intersects(FRAME):
            continue
        k = RENAME.get(sn["file"], {}).get(POWER[name], POWER[name])
        if k == "judea" and (sn.get("judea") or ("source",))[0] != "source":
            k = "rome"
        items.append([name, k, g.intersection(FRAME)])
    # moves: (area, power key or source name, new power) — the part of those states inside the area changes hands
    for area, frm, to in sn.get("moves", []):
        a = AREAS[area]
        extra = []
        for it in items:
            if it[1] == to or frm not in (it[0], it[1]):
                continue
            part = it[2].intersection(a)
            if part.is_empty:
                continue
            it[2] = it[2].difference(a)
            if to != "none":
                extra.append([it[0] + " (moved)", to, part])
        items += extra
    groups, others = {}, []
    for name, k, g in items:
        if g.is_empty:
            continue
        if k == "other":
            others.append((name, g))
        groups.setdefault(k, []).append(g)
    jd = sn.get("judea")
    if jd and jd[0] != "source":
        poly = Polygon({"small": JUDEA_SMALL, "early": HASMONEAN_EARLY, "hasmonean": HASMONEAN, "herod": HEROD}[jd[0]])
        for k in list(groups):
            groups[k] = [g.difference(poly) for g in groups[k]]
        groups.setdefault("judea", []).append(poly)
    raw = {k: unary_union(gs).buffer(0) for k, gs in groups.items()}
    raw = {k: u for k, u in raw.items() if not u.is_empty}
    order = sorted(raw, key=lambda k: (k == "other", k != "judea", -raw[k].area))
    claimed = Polygon()
    shapes = []
    for k in order:
        u = raw[k]
        if k != "judea":
            rivals = unary_union([v for kk, v in raw.items() if kk != k])
            u = u.buffer(GROW, join_style=1).difference(rivals.difference(u)).difference(claimed).union(u.difference(claimed))
        claimed = claimed.union(u)
        u = u.simplify(0.02, preserve_topology=True).buffer(0)
        if u.is_empty:
            continue
        # the page clips the shapes to the land path itself; here the land only places the label and sizes it
        on_land = u if k == "judea" else u.intersection(LAND)
        if on_land.is_empty:
            continue
        at, area = label_at(on_land)
        shapes.append({"k": k, "d": path(u), "at": at, "a": round(area, 2)})
    labels = []
    for name, g in others:
        g = g.intersection(LAND)
        if name in OTHER_HE and g.area > 1.5:
            at, _ = label_at(g)
            labels.append({"n": OTHER_HE[name], "at": at})
    out["snaps"].append({**{k: v for k, v in sn.items() if k in ("key", "rows", "year", "text", "move")},
                         "shapes": shapes, "labels": labels})
    print(sn["key"], sorted((s["k"], s["a"]) for s in shapes))

(ROOT / "site" / "empires.js").write_text(
    "// Generated by dorot/tools/empires.py from aourednik/historical-basemaps (GPL-3.0), simplified;"
    " Judea drawn by hand. Do not edit by hand.\nwindow.EMPIRES = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
