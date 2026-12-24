"""Build the CIREN irrigation overlay. A geographic feature has no delivery status."""
from hashlib import sha256
import json
from urllib.parse import urlencode

SOURCE = "https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_DE_RIEGO_CIREN/MapServer"
ENVELOPE = "-71.35,-33.76,-70.38,-33.29"
PAGE = 1000


def validate(features, expected):
    if not expected or len(features) != expected:
        raise ValueError("Incomplete irrigation inventory")
    if len({row['id'] for row in features}) != expected:
        raise ValueError("Duplicate irrigation identifiers")


def query(layer, key, download, **extra):
    params = dict(where="1=1", geometry=ENVELOPE, geometryType="esriGeometryEnvelope",
                  inSR=4326, spatialRel="esriSpatialRelIntersects", **extra)
    url = f"{SOURCE}/{layer}/query?" + urlencode(params)
    data = json.loads(download(f"ciren-2025-{layer}-{key}.json", url).read_text())
    if "error" in data:
        raise ValueError(f"CIREN layer {layer} failed")
    return data


def features(layer, fields, download):
    count = query(layer, "count", download, returnCountOnly="true", f="json")["count"]
    rows = []
    for offset in range(0, count, PAGE):
        page = query(layer, offset, download, resultOffset=offset, resultRecordCount=PAGE,
                     orderByFields=fields[0], outFields=",".join(fields), returnGeometry="true",
                     outSR=32719, geometryPrecision=1, f="geojson")
        if not page["crs"]["properties"]["name"].endswith("32719"):
            raise ValueError("Unexpected irrigation coordinate system")
        rows.extend(page["features"])
    validate(rows, count)
    return rows


def projected(part, grid):
    return [[grid(p) for p in ring] for ring in part]


def zone(feature, grid):
    geo, props = feature["geometry"], feature["properties"]
    if geo["type"] not in ("Polygon", "MultiPolygon"):
        raise ValueError("Unexpected irrigation geometry")
    parts = geo["coordinates"] if geo["type"] == "MultiPolygon" else [geo["coordinates"]]
    return dict(id=feature["id"], province=props["nom_prov"], hectares=props["area_ha"],
                parts=[projected(part, grid) for part in parts])


def build(download, output, west, north, step, basin):
    import works
    def grid(p):
        return [round((p[0]-west)/step, 4), round((north-p[1])/step, 4)]
    zones = features(4, ["objectid", "nom_prov", "area_ha"], download)
    intakes = features(12, ["objectid_1", "nomcan"], download)
    result = dict(source=SOURCE, year=2025, bounds=ENVELOPE, zoneCount=len(zones),
                  intakeCount=len(intakes), zones=[zone(z,grid) for z in zones],
                  intakes=[dict(id=i["id"], name=i["properties"]["nomcan"],
                                point=grid(i["geometry"]["coordinates"])) for i in intakes])
    result.update(works.build(download,basin,grid,step))
    result["version"] = sha256(json.dumps(result).encode()).hexdigest()[:16]
    path = output/"irrigation.json"
    tmp = path.with_suffix(".partial")
    tmp.write_text(json.dumps(result, separators=(",",":")))
    tmp.replace(path)
    print(len(zones), "irrigation areas and", len(intakes), "intakes")
