"""CNR source sections on the two sides of the Mapocho confluence."""
from urllib.parse import urlencode
import json

BASE = "https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer"
SECTIONS = {
    "05753010001": ("rio mapocho", "mapocho"),
    "05753020001": ("rio san francisco", "sf"),
    "05753030001": ("rio molina", "molina"),
    "05700010011": ("rio maipo 1a seccion", "maipo"),
    "05700010021": ("rio maipo 2a seccion", "maipo"),
    "05700010031": ("rio maipo 3a seccion", "bajo"),
}


def where(field):
    return " OR ".join(f"{field} LIKE '{key}%'" for key in SECTIONS)


def inventory(download):
    def query(tag, **options):
        url = BASE + "/2/query?" + urlencode(dict(where=where("codcan"), **options))
        return json.loads(download(f"cnr-sections-2-{tag}.json", url).read_text())
    expected = query("count", returnCountOnly="true", f="json")["count"]
    result = query("lines-9", outFields="codcan,nomcan,origen,fuentehid,tipo_canal",
                   orderByFields="codcan", returnGeometry="true", outSR=4326,
                   geometryPrecision=9, f="geojson")
    codes = [row["properties"]["codcan"] for row in result["features"]]
    if not expected or len(codes) != expected or len(set(codes)) != expected:
        raise ValueError("Incomplete CNR line inventory or duplicate code")
    return result


def supply(row):
    code = row["codcan"]
    source, reach = SECTIONS[code[:11]]
    if len(code) != 23 or not code.isdigit() or source != row["fuentehid"]:
        raise ValueError("Unexpected CNR section or canal code")
    return reach


def partition(rows, rivers, step):
    from works import offset
    shapes = {row["id"]:row["lines"] for row in rivers + rows}
    groups = {"canals":[], "unresolved":[]}
    for row in rows:
        if row["parent"] is None:
            groups["unresolved"].append(row)
            continue
        parent = shapes[row["parent"]]
        gap = min(offset(p, parent) for line in row["lines"] for p in (line[0], line[-1]))
        row["gapMeters"] = round(gap * step)
        groups["canals"].append(row)
    return groups
