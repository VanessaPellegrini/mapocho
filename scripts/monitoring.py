"""Ingest the reviewed ACHIPIA revision without inferring hydraulic operation."""
from decimal import Decimal
from hashlib import sha256
from io import BytesIO
import re
from pypdf import PdfReader

URL = "https://www.achipia.gob.cl/wp-content/uploads/2026/12/Minuta-Tecnica-de-Evaluacion-de-Riesgo-N%C2%B012-1.pdf"
DIGEST = "9114f4ebfffad3b718f1eb9bfb3059baf11438c8499d7c7502de36c3f34e993b"
HEADER = "Punto Hora Mn Cu Cd Zn Al Fe SO4 CE pH"
MODEL = "Metal Previsto (p50) Mallarauco Lo Aguirre Razón entre los dos canales"
SITES = {
    "BC7": ("Las Mercedes", "05753010001100000000000"),
    "EBA": ("Esperanza Bajo", "05753010001170000000000"),
    "LAG": ("Lo Aguirre", "05753010001240000000000"),
    "MAL": ("Mallarauco", None),
}


def station(canals, name, expected):
    roots = [c["id"] for c in canals if c["name"] == name and c["parent"] == "mapocho"]
    if expected and roots != [expected]:
        raise ValueError(f"Review canal match for {name}")
    return dict(name=name, canal=expected, samples=[])


def number(raw):
    if not re.fullmatch(r"\d{1,3}(?:\.\d{3})*(?:,\d+)?", raw):
        raise ValueError(f"Unexpected numeric format {raw}")
    return raw.replace(".", "").replace(",", ".")


def table(pdf, page, header, count):
    text = pdf.pages[page-1].extract_text(extraction_mode="layout")
    lines = [" ".join(line.split()) for line in text.splitlines() if line.strip()]
    start = lines.index(header) + 1
    return lines[start:start+count]


def sample(code, page, line, continuation):
    name, time, raw = re.split(r" (\d\d:\d\d) ", line)
    label, _, rest = continuation.partition(f"({code})")
    if (name + " " + label).strip() != SITES[code][0]:
        raise ValueError(f"Unexpected station {code}")
    censored = "menor que" in raw
    if censored:
        raw = raw.replace("menor que", rest.strip())
    values = dict(zip(HEADER.split()[2:], map(number, raw.split()), strict=True))
    if censored:
        values["Cd"] = "<" + values["Cd"]
    return dict(page=page, time=time, values=values)


def compare(lines, stations):
    result = {}
    for line in lines:
        metal, median, mal, lag, _ = line.split()
        row = dict(p50=number(median))
        for code, value in (("MAL", mal), ("LAG", lag)):
            actual = stations[code]["samples"][0]["values"][metal]
            if actual != number(value):
                raise ValueError("Observation differs between ACHIPIA tables")
            row[code] = str(Decimal(actual) - Decimal(row["p50"]))
        result[metal] = row
    return result


def snapshot(raw, canals):
    if sha256(raw).hexdigest() != DIGEST:
        raise ValueError("Unreviewed ACHIPIA revision")
    pdf = PdfReader(BytesIO(raw))
    stations = {code: station(canals,*site) for code,site in SITES.items()}
    for page in (9, 10):
        rows = table(pdf, page, HEADER, 8)
        for i, code in enumerate(stations):
            stations[code]["samples"].append(sample(code,page,*rows[i*2:i*2+2]))
    units = dict.fromkeys(HEADER.split()[2:], "mg/L")
    units.update(CE="µS/cm", pH="")
    return dict(source=URL, units=units, provider="ANAM", scope="water samples at named sites only",
                matching="name only, no sampling coordinates", residual="observed minus shared p50, mg/L, AM only", sha256=DIGEST, date="2026-12-21", issued="2026-12-22",
                stations=stations, comparison=compare(table(pdf,37,MODEL,5),stations),
                cessation=dict(canal=stations["BC7"]["canal"], date="2026-12-19",
                               issued="2026-12-21", source="https://diarioellabrador.cl/index.php/2026/12/21/tras-cierre-de-la-bocatoma-del-canal-las-mercedes-gobierno-anuncia-monitoreo-de-aguas-de-riego-y-cultivos/"))
