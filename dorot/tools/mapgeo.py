"""Cut map outlines for the map page from Natural Earth (public domain, naturalearthdata.com).

Writes site/map-geo.js: for each frame (Eretz Israel, Babylonia and a small overview), its size and SVG
paths for land, lakes and rivers, plus the projection, so the page can place the cities.

  python3 tools/mapgeo.py /path/to/natural-earth-geojson-folder
"""
import json
import math
import sys
from pathlib import Path

from shapely.geometry import box, shape, LineString, MultiLineString, Polygon, MultiPolygon, GeometryCollection

ROOT = Path(__file__).resolve().parent.parent
NE = Path(sys.argv[1])

# lon_min, lon_max, lat_min, lat_max, width in px
FRAMES = {
    "ey": (34.3, 35.95, 31.3, 33.32, 560),
    "bv": (43.3, 45.35, 31.85, 33.6, 620),
    "ov": (33.6, 48.2, 29.2, 37.6, 360),
    # the world the sages lived in, for the floating map: from Spain and Britain (Rome at its widest)
    # to the eastern edge of Parthia and Persia, and from Upper Egypt and Arabia to the Black Sea steppe
    "all": (-10.5, 68.0, 22.0, 56.5, 3000),
}
# today's places, in grey, so the reader can find their way: (name, lat, lon)
MODERN = {
    "ey": [("תל אביב-יפו", 32.08, 34.78), ("חיפה", 32.79, 34.99), ("נתניה", 32.33, 34.86), ("אשדוד", 31.80, 34.65),
           ("אשקלון", 31.67, 34.57), ("חדרה", 32.43, 34.92), ("עפולה", 32.61, 35.29), ("נצרת", 32.70, 35.30),
           ("צפת", 32.965, 35.496), ("עכו", 32.93, 35.08), ("נהריה", 33.005, 35.095), ("בית שאן", 32.50, 35.50),
           ("שכם", 32.22, 35.26), ("חברון", 31.53, 35.095), ("קריית שמונה", 33.207, 35.57), ("צור", 33.27, 35.20),
           ("עמאן", 31.95, 35.91)],
    "bv": [("בגדאד", 33.315, 44.366), ("פלוג'ה", 33.35, 43.78), ("חילה", 32.48, 44.42), ("כרבלא", 32.616, 44.024),
           ("נג'ף", 31.99, 44.33), ("דיוואניה", 31.99, 44.92), ("כות", 32.5, 45.82)],
}
# country names, in dark grey: (name, lat, lon)
COUNTRIES = {
    "all": [("איטליה", 42.6, 13.2), ("יוון", 39.3, 21.9), ("טורקיה", 39.0, 33.0), ("מצרים", 28.6, 30.4), ("לוב", 29.4, 21.0),
            ("סוריה", 35.2, 38.6), ("עיראק", 33.2, 42.5), ("איראן", 33.8, 48.6), ("ירדן", 30.8, 36.6), ("ערב הסעודית", 26.0, 44.0),
            ("ספרד", 40.0, -3.8), ("צרפת", 46.8, 2.4), ("בריטניה", 52.6, -1.6), ("גרמניה", 51.0, 10.2), ("אוקראינה", 49.0, 31.5),
            ("רומניה", 45.8, 24.9), ("תוניסיה", 33.9, 9.4), ("אלג'יריה", 32.5, 2.8), ("אפגניסטן", 33.9, 65.5),
            ("טורקמניסטן", 39.0, 59.5), ("אוזבקיסטן", 41.6, 63.5), ("פקיסטן", 28.5, 66.5), ("אומן", 22.6, 57.5)],
    "ey": [("לבנון", 33.2, 35.42), ("סוריה", 32.93, 35.875), ("ירדן", 31.75, 35.8)],
    "bv": [("עיראק", 33.5, 44.95)],
}
# drawn: international lines, the Lebanon line and the Golan ceasefire line; not the 1949 armistice lines
BORDER_KINDS = ("International boundary", "Indefinite", "Line of control")

RIVERS = {"Nile", "Jordan", "Tigris", "Dicle", "Euphrates", "Firat", "Al Furat", "Hindiyah Channel", "Shatt al Hillah", "Gharraf Canal", "Shatt al Arab", "Danube", "Rhine"}


def load(name):
    return json.load(open(NE / f"{name}.geojson"))["features"]


land = [shape(f["geometry"]) for f in load("ne_10m_land")]
lakes = [(f["properties"].get("name"), shape(f["geometry"])) for f in load("ne_10m_lakes")]
borders = [shape(f["geometry"]) for f in load("ne_10m_admin_0_boundary_lines_land")
           if (f["properties"].get("FEATURECLA") or "").startswith(BORDER_KINDS)]
rivers = [(f["properties"].get("name"), shape(f["geometry"])) for f in load("ne_10m_rivers_lake_centerlines")]


def frame_proj(lo0, lo1, la0, la1, W):
    kx = math.cos(math.radians((la0 + la1) / 2))
    s = W / ((lo1 - lo0) * kx)
    H = round((la1 - la0) * s)
    return {"lon0": lo0, "lat1": la1, "kx": kx, "s": s, "w": W, "h": H}


def path_of(geom, P, tol):
    def xy(c):
        return ((c[0] - P["lon0"]) * P["kx"] * P["s"], (P["lat1"] - c[1]) * P["s"])

    out = []

    def ring(coords, close):
        pts = [xy(c) for c in coords]
        if len(pts) < 2:
            return
        out.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + ("Z" if close else ""))

    def walk(g):
        if g.is_empty:
            return
        if isinstance(g, Polygon):
            ring(g.exterior.coords, True)
            for i in g.interiors:
                ring(i.coords, True)
        elif isinstance(g, LineString):
            ring(g.coords, False)
        elif isinstance(g, (MultiPolygon, MultiLineString, GeometryCollection)):
            for x in g.geoms:
                walk(x)

    walk(geom.simplify(tol, preserve_topology=True))
    return "".join(out)


out = {}
for key, (lo0, lo1, la0, la1, W) in FRAMES.items():
    P = frame_proj(lo0, lo1, la0, la1, W)
    b = box(lo0, la0, lo1, la1)
    tol = (lo1 - lo0) / W * 0.8
    L = [g.intersection(b) for g in land if g.intersects(b)]
    lk = [g.intersection(b) for n, g in lakes if g.intersects(b)]
    rv = [(n, g.intersection(b)) for n, g in rivers if n in RIVERS and g.intersects(b)]
    out[key] = {
        **{k: round(v, 6) for k, v in P.items()},
        "land": "".join(path_of(g, P, tol) for g in L),
        "lakes": "".join(path_of(g, P, tol) for g in lk),
        "rivers": "".join(path_of(g, P, tol) for n, g in rv),
        "borders": "".join(path_of(g.intersection(b), P, tol) for g in borders if g.intersects(b)),
        "modern": [[n, round((lon - lo0) * P["kx"] * P["s"], 1), round((la1 - lat) * P["s"], 1)]
                   for n, lat, lon in MODERN.get(key, []) if lo0 < lon < lo1 and la0 < lat < la1],
        "countries": [[n, round((lon - lo0) * P["kx"] * P["s"], 1), round((la1 - lat) * P["s"], 1)]
                      for n, lat, lon in COUNTRIES.get(key, [])],
    }
    print(key, P["w"], P["h"], len(out[key]["land"]), len(out[key]["lakes"]), len(out[key]["rivers"]))

(ROOT / "site" / "map-geo.js").write_text(
    "// Generated by dorot/tools/mapgeo.py from Natural Earth (public domain). Do not edit by hand.\nwindow.MAPGEO = "
    + json.dumps(out, separators=(",", ":"))
    + ";\n"
)
