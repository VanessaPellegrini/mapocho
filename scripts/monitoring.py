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


PDF_ROOT = "https://www.achipia.gob.cl/wp-content/uploads/2026/12/"
REPORTS = {
    13: dict(source=PDF_ROOT + "Minuta-Tecnica-N%C2%B013_-seguimiento-del-riesgo-en-inocuidad-evento-Los-Bronces.pdf",
             sha256="cadeab7770579a12a595c4543789cec476ece879a9d5bbb87d82ca10e2e3b5b5"),
    14: dict(source=PDF_ROOT + "Minuta-Tecnica-N%C2%B014_-seguimiento-de-los-riesgos-agronomicos-y-de-inocuidad-evento-Los-Bronces.pdf",
             sha256="7b1f5308d832e50b6987f05febcba96683f592ca0fa9896040ec8e7a96be34ee"),
}
COLUMNS = {13: "Mn Cu Cd SO4 CE pH", 14: "Mn Cu Cd SO4 Al Fe CE"}


def reviewed(report, raw):
    if sha256(raw).hexdigest() != REPORTS[report]["sha256"]:
        raise ValueError("Unreviewed ACHIPIA revision")
    return PdfReader(BytesIO(raw))


def page_text(pdf, page):
    text = " ".join(pdf.pages[page-1].extract_text().split())
    return re.sub(r" \((?:cumple|[\d,]+×)\)", "", text).replace("< ", "<")


def result(raw):
    return ("<" if raw.startswith("<") else "") + number(raw.removeprefix("<"))


def read_visit(stations, code, text, report, page):
    site = stations[code]
    match = re.search(re.escape(site["name"]) + r"(?:, BC7)? \((\d\d:\d\d)\) (.+)", text)
    if not match:
        raise ValueError(f"Missing station {code} in ACHIPIA {report}")
    time, raw = match.groups()
    visit = dict(report=report, page=page, time=time, **REPORTS[report])
    if raw.startswith("canal seco"):
        site["dry"] = visit
        return
    columns = COLUMNS[report].split()
    values = dict(zip(columns, map(result, raw.split()[:len(columns)]), strict=True))
    site["samples"].append(dict(**visit, values=values))


def survey(record, date):
    sites = {code: dict(site, samples=[]) for code, site in record["stations"].items()}
    return dict(date=date, issued="2026-12-23", published="2026-12-24", stations=sites)


def series(root, canals):
    record = snapshot((root/"achipia-12.pdf").read_bytes(), canals)
    for site in record["stations"].values():
        for row in site["samples"]:
            row.update(report=12, source=URL, sha256=DIGEST)
    second = survey(record, "2026-12-22")
    third = survey(record, "2026-12-23")
    morning = reviewed(13, (root/"achipia-13.pdf").read_bytes())
    pages = {9: page_text(morning, 9), 10: page_text(morning, 10)}
    later = reviewed(14, (root/"achipia-14.pdf").read_bytes())
    evening, last = page_text(later, 8).split("23-12 mañana")
    for code, page in (("BC7", 9), ("EBA", 9), ("MAL", 9), ("LAG", 10)):
        read_visit(second["stations"], code, pages[page], 13, page)
        read_visit(second["stations"], code, evening, 14, 8)
        read_visit(third["stations"], code, last, 14, 8)
    second["stations"]["MAL"]["samples"][1]["review"] = dict(parameter="CE", page=9)
    return dict(record, followups=[second, third])
