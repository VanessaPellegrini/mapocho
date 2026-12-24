# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2.2,<3", "pillow>=11,<14", "pyproj>=3.7,<4", "osmium>=4,<5", "pypdf==6.21.4"]
# ///
"""Prepare a local, attributed snapshot from the original public providers."""
from datetime import datetime
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlencode
import subprocess
import argparse
import json
import numpy as np
import osmium
import context
import irrigation
import headwaters
import monitoring
from PIL import Image
from pyproj import Transformer

OUT = Path("web/public/data")
WIDTH, HEIGHT = 1024, 714
WEST, NORTH, STEP = 222000, 6368000, 200
PROJECT = Transformer.from_crs(4326, 32719, always_xy=True)
BASE = "https://esri.ciren.cl/server/rest/services/IDEMINAGRI/INFRAESTRUCTURA_RIEGO_DESCARGA/MapServer/2/query"
SOURCES = {
    "achipia-12.pdf": monitoring.URL,
    "canals.json": BASE + "?" + urlencode(dict(
        where="fuentehid='rio mapocho'", outFields="codcan,nomcan,origen,fuentehid,tipo_canal",
        returnGeometry="true", outSR=4326, geometryPrecision=5, f="geojson")),
    "dga.json": "https://sniaqa.mop.gob.cl/informes-laboratorio-ambiental/api/datos/informes.json",
    "chile.pbf": "https://download.geofabrik.de/south-america/chile-latest.osm.pbf",
}
RIVERS = {"Río San Francisco", "Río Mapocho", "Río Molina", "Río Maipo", "Estero Dolores"}


def fetch(root, key, url):
    path = root / key
    if not path.exists():
        print("Downloading", key, flush=True)
        tmp = path.with_suffix(".part")
        subprocess.run(["curl", "--fail", "--location", "--retry", "2", "--silent",
                        "--show-error", "--output", str(tmp), url], check=True)
        tmp.replace(path)
    return path


def point(lon, lat):
    x, y = PROJECT.transform(lon, lat)
    return [round((x-WEST)/STEP, 3), round((NORTH-y)/STEP, 3)]


def terrain(root):
    y, x = np.indices((HEIGHT, WIDTH))
    lon, lat = PROJECT.transform(WEST + STEP*x, NORTH - STEP*y, direction="INVERSE")
    u = (lon + 180) / 360 * 512
    v = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) * 256
    grid = np.zeros(x.shape, dtype="<i2")
    for tx, ty in sorted(set(zip(u.astype(int).flat, v.astype(int).flat))):
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/{tx}/{ty}.png"
        tile = np.array(Image.open(fetch(root, f"{tx}-{ty}.png", url))).astype(int)
        mask = (u.astype(int) == tx) & (v.astype(int) == ty)
        rgb = tile[(v[mask]*256).astype(int)%256, (u[mask]*256).astype(int)%256]
        grid[mask] = rgb[:, 0]*256 + rgb[:, 1] - 32768
    return grid.tobytes()


def ways(path):
    stream = osmium.FileProcessor(path).with_locations("sparse_mem_array")
    stream.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    stream.with_filter(osmium.filter.KeyFilter("waterway"))
    for way in stream:
        name = way.tags.get("name")
        if name in RIVERS and way.tags["waterway"] in ("river", "stream"):
            yield name, [(n.lon, n.lat) for n in way.nodes if n.location.valid()]


def corridor(path):
    network = {name: [] for name in RIVERS}
    for name, line in ways(path):
        if line and -71.8 < line[0][0] < -70.1 and -33.9 < line[0][1] < -33:
            network[name].append(line)
    return network


def split_maipo(raw):
    def vertices(key):
        return {point for line in raw[key] for point in line}
    shared = vertices("Río Mapocho") & vertices("Río Maipo")
    if len(shared) != 1:
        raise ValueError("Review the Mapocho–Maipo junction in the new OSM extract")
    junction = shared.pop()
    sides = {"maipo": [], "bajo": []}
    for line in raw["Río Maipo"]:
        for part in cut(line, junction):
            sides[maipo_side(part, junction)].append(part)
    return sides


def cut(line, junction):
    if junction in line[1:-1]:
        i = line.index(junction)
        return [line[:i+1], line[i:]]
    return [line]


def maipo_side(part, junction):
    if part[0] == junction:
        return "bajo"
    if part[-1] == junction:
        return "maipo"
    return "bajo" if part[len(part)//2][0] < junction[0] else "maipo"


def rivers(path):
    raw = corridor(path)
    branch = raw["Estero Dolores"]
    upper, raw["Río San Francisco"] = headwaters.split(raw["Río San Francisco"], branch, cut)
    reaches = []
    for key, name in [("sf","Río San Francisco"), ("molina","Río Molina"), ("mapocho","Río Mapocho")]:
        reaches.append(dict(id=key,name=name,lines=raw[name]))
    sides = split_maipo(raw)
    reaches.append(dict(id="maipo",name="Río Maipo · aporte",lines=sides["maipo"]))
    reaches.append(dict(id="bajo",name="Río Maipo · tramo bajo",lines=sides["bajo"]))
    reaches.append(dict(id="sf-upper",name="San Francisco · cabecera oriental",lines=upper))
    reaches.append(dict(id="dolores",name="Estero Dolores",lines=branch))
    for reach in reaches:
        reach["lines"] = [[point(*p) for p in line] for line in reach["lines"]]
    return reaches


def canals(path):
    source = json.loads(path.read_text())
    features = source["features"]
    if source.get("exceededTransferLimit"):
        raise ValueError("Incomplete canal inventory")
    ids = {"rio mapocho":"mapocho"}
    for item in features:
        row = item["properties"]
        key = row["nomcan"]
        ids[key] = None if key in ids else row["codcan"]
    result = []
    for item in features:
        row, geo = item["properties"], item["geometry"]
        coords = geo["coordinates"]
        parts = [coords] if geo["type"] == "LineString" else coords
        lines = [[point(*p) for p in line] for line in parts]
        result.append(dict(id=row["codcan"],name=row["nomcan"].title(),
                           parent=ids.get(row["origen"]),lines=lines))
    return sorted(result, key=lambda item:item["name"])


def reports(source):
    # Link to the complete signed documents. Never extract analytical results.
    for report in source["informes"]:
        if report["tipoMuestra"] == "INCIDENCIA AMBIENTAL":
            issued = datetime.strptime(report["fechaEmision"], "%d-%m-%Y").date()
            yield dict(number=report["numero"], issued=str(issued), url=report["validacion"])


def main(root):
    root.mkdir(parents=True,exist_ok=True)
    for key, url in SOURCES.items():
        fetch(root,key,url)
    dga = json.loads((root/"dga.json").read_text())
    elevation = terrain(root)
    data = dict(width=WIDTH,height=HEIGHT,step=STEP,west=WEST,north=NORTH,
                inspection=headwaters.inspection(WEST,NORTH,STEP),
                generated=dga["generado"], reports=list(reports(dga)),
                rivers=rivers(root/"chile.pbf"),canals=canals(root/"canals.json"))
    data["monitoring"] = monitoring.snapshot((root/"achipia-12.pdf").read_bytes(), data["canals"])
    data["release"] = sha256(json.dumps(data).encode()+elevation).hexdigest()[:16]
    OUT.mkdir(parents=True,exist_ok=True)
    (OUT/"height.bin").write_bytes(elevation)
    (OUT/"basin.json").write_text(json.dumps(data,separators=(",",":")))
    def to_geographic(p):
        return PROJECT.transform(WEST + STEP*p[0], NORTH - STEP*p[1], direction="INVERSE")

    near = context.proximity([[to_geographic(p) for p in line]
                              for reach in data["rivers"]+data["canals"] for line in reach["lines"]])
    context.build(root/"chile.pbf",near,point,OUT,data["release"])
    irrigation.build(lambda key,url:fetch(root,key,url), OUT, WEST, NORTH, STEP, data)
    print(data["release"],len(data["canals"]),"canals")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache",type=Path,default=Path("target/sources"))
    main(parser.parse_args().cache)
