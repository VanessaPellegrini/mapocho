"""Keep inspection coordinates separate from the OSM water network."""

def inspection(west, north, step):
    # SMA DFZ-2026-3207-XIII-RCA, PDF pp. 25–26. WGS84 UTM 19S.
    records = [
        ("N", "Planta de neutralización", 375339, 6328598, None),
        ("P1", "Plomito y Dolores", 375315, 6328477, 6.5),
        ("P2", "San Francisco", 375395, 6328219, 6.34),
        ("P3", "San Francisco antes de Yerba Loca", 373646, 6313673, 6.3),
    ]
    sites = [
        dict(id=key, name=name, east=x, north=y, ph=ph,
             point=[(x-west)/step, (north-y)/step])
        for key, name, x, y, ph in records
    ]
    return dict(date="2026-12-01", document="DFZ-2026-3207-XIII-RCA",
                source="https://snifa.sma.gob.cl/General/Descargar/1104458097#page=26",
                sites=sites)


def shared_vertex(main, branch):
    nodes = {p for line in main for p in line}
    common = nodes.intersection(p for line in branch for p in line)
    if len(common) != 1:
        raise ValueError("Review the Dolores–San Francisco junction")
    return common.pop()


def follow(parts, junction, side):
    result = []
    while True:
        matches = [line for line in parts if line[side] == junction]
        if not matches:
            return result
        if len(matches) > 1:
            raise ValueError("Ambiguous headwater direction")
        line = matches[0]
        result.append(line)
        parts.remove(line)
        junction = line[-1-side]


def split(main, branch, cut):
    junction = shared_vertex(main, branch)
    incoming = branch.copy()
    follow(incoming, junction, -1)
    parts = [part for line in main for part in cut(line, junction)]
    upstream = follow(parts, junction, -1)
    downstream = follow(parts, junction, 0)
    if parts or incoming or not upstream or not downstream:
        raise ValueError("Review disconnected headwater geometry")
    return upstream, downstream
