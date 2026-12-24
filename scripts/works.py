"""Read candidate CNR works independently of service records and water quality."""
import json
import sections
from math import dist
import unicodedata
from urllib.parse import urlencode
from pyproj.transformer import AreaOfInterest, TransformerGroup

SOURCE = sections.BASE
# Use the transformation covering central Chile, not the South America fallback.
GROUP = TransformerGroup(24879, 32719, always_xy=True,
                         area_of_interest=AreaOfInterest(-71.4, -33.9, -70.3, -33.2))
PROJECT = next(t for t in GROUP.transformers if "PSAD56 to WGS 84 (16)" in t.description)
LAYERS = {0: ("cod_boc", "tip_boc"), 1: ("cod_sing", "tip_sing")}


def project(row):
    if (row["datum"],row["huso"]) != ("PSAD56","19S"):
        raise ValueError("Unexpected CNR datum")
    try:
        east, north = float(row["este"]), float(row["norte"])
    except TypeError as exc:
        raise ValueError("Missing CNR coordinates") from exc
    if not (200000 < east < 400000 and 6200000 < north < 6400000):
        raise ValueError("Outside the regional extract")
    return PROJECT.transform(east,north,errcheck=True)


def segment(point,a,b):
    dx,dy = b[0]-a[0], b[1]-a[1]
    squared = dx*dx+dy*dy
    if not squared:
        return dist(point,a)
    at = ((point[0]-a[0])*dx+(point[1]-a[1])*dy)/squared
    t = min(1,max(0,at))
    return dist(point,(a[0]+t*dx,a[1]+t*dy))


def offset(point,lines):
    return min(segment(point,a,b) for line in lines for a,b in zip(line,line[1:]))


def name(value):
    return "".join(c for c in unicodedata.normalize("NFD",value.strip().lower())
                   if not unicodedata.combining(c))


def flags(label,target,meters):
    issues = []
    if name(label) != name(target):
        issues.append("name")
    if meters > 100:
        issues.append("distance")
    return issues


def checked(page,expected):
    if page.get("spatialReference",{}).get("wkid") != 32719:
        raise ValueError("Unexpected geometry reference")
    if page.get("exceededTransferLimit") or not expected or len(page["features"]) != expected:
        raise ValueError("Incomplete works inventory")
    return page["features"]


def canal_id(code,canals):
    if len(code)!=25 or not code.isdigit() or code[:23] not in canals:
        raise ValueError("Unknown canal code for work")
    return code[:23]


def work(row,layer,canals,grid,step):
    fields = row["attributes"]
    code_key,kind_key = LAYERS[layer]
    code = fields[code_key]
    canal = canal_id(code,canals)
    coords = project(fields)
    point = grid(coords)
    other = [row["geometry"][k] for k in ("x","y")]
    distance = offset(point,canals[canal]["lines"])*step
    return dict(code=code,layer=layer,canal=canal,name=fields["nom_can"],kind=fields[kind_key],
                point=point,psad56=[fields["este"],fields["norte"]],geometry=other,
                disagreement=round(dist(coords,other)),offset=round(distance,2),
                flags=flags(fields["nom_can"],canals[canal]["name"],distance))


def load(layer,download):
    key,kind = LAYERS[layer]
    def fetch(tag, **options):
        params = dict(f="json",where=sections.where(key),**options)
        url = f"{SOURCE}/{layer}/query?"+urlencode(params)
        path = download(f"cnr-sections-{layer}-{tag}.json",url)
        return json.loads(path.read_text())
    count = fetch("count",returnCountOnly="true")["count"]
    if not count:
        raise ValueError("Empty CNR works inventory")
    rows = []
    for start in range(0,count,1000):
        page = fetch(start,outFields=f"{key},nom_can,{kind},datum,huso,norte,este",
                     orderByFields=key,outSR=32719,returnGeometry="true",geometryPrecision=2,
                     resultOffset=start,resultRecordCount=1000)
        if page["spatialReference"]["wkid"] != 32719:
            raise ValueError("Unexpected geometry reference")
        rows.extend(page["features"])
    return checked({**page,"features":rows},count)


def build(download,basin,grid,step):
    canals = {c["id"]:c for c in basin["canals"]+basin["unresolved"]}
    rows = [work(row,layer,canals,grid,step) for layer in LAYERS for row in load(layer,download)]
    if len({(r["layer"],r["code"]) for r in rows})!=len(rows):
        raise ValueError("Duplicate CNR work")
    return dict(works=rows,worksSource=SOURCE,network=basin["release"],
                conversion=PROJECT.description)
