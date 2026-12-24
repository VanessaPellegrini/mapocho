"""Build optional context tiles in a corridor near mapped waterways."""
from collections import defaultdict
import json
import osmium

CELL = 24


def key(location):
    return round(location[0]*100), round(location[1]*100)


def proximity(lines):
    near = set()
    for line in lines:
        for point in line:
            near.add(key(point))
    return {(x+i, y+j) for x,y in near for i in range(-1,2) for j in range(-1,2)}


def kind(tags):
    if 'building' in tags:
        return 'building'
    if 'highway' in tags:
        return 'bridge' if tags.get('bridge') in ('yes','viaduct') else 'road'
    if tags.get('leisure') == 'park':
        return 'park'
    return {'farmland':'field','vineyard':'field','orchard':'field','forest':'park'}.get(tags.get('landuse'))


def near_way(way, area):
    if len(way.nodes) < 2:
        return False
    start = way.nodes[0]
    return start.location.valid() and key((start.lon,start.lat)) in area


def features(path, area, project):
    stream = osmium.FileProcessor(path).with_locations('sparse_mem_array')
    stream.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    stream.with_filter(osmium.filter.KeyFilter('building','highway','leisure','landuse'))
    for way in stream:
        if near_way(way,area):
            category = kind(way.tags)
            if category:
                geometry = [project(n.lon,n.lat) for n in way.nodes if n.location.valid()]
                yield category, geometry, way.tags.get('name')


def build(path, area, project, output, release):
    folder = output / 'tiles'
    folder.mkdir(exist_ok=True)
    tiles = defaultdict(list)
    streets = {}
    for category, line, name in features(path,area,project):
        x,y = line[len(line)//2]
        tiles[f'{int(x//CELL)}-{int(y//CELL)}'].append((category,line))
        if name and category == 'road':
            streets.setdefault(name,[x,y])
    for tile, values in tiles.items():
        (folder / f'{tile}.json').write_text(json.dumps(values,separators=(',',':')))
    metadata = dict(release=release, size=CELL, tiles=sorted(tiles), streets=streets)
    (output/'context.json').write_text(json.dumps(metadata,ensure_ascii=False))
    print(len(tiles),'tiles',len(streets),'street names')
