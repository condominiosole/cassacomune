#!/usr/bin/env python3
"""Aggiunge a dati.json lo storico dettagliato letto dal foglio Versamenti."""
import json, re, sys, zipfile, xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

NS = {
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
}

def cell_text(cell):
    parts = []
    for elem in cell.iter():
        if elem.tag.rsplit("}", 1)[-1] == "p":
            txt = "".join(elem.itertext()).strip()
            if txt:
                parts.append(txt)
    if parts:
        return " ".join(parts).strip()
    return " ".join("".join(cell.itertext()).split()).strip()

def read_sheet(ods, wanted):
    with zipfile.ZipFile(ods) as z:
        root = ET.fromstring(z.read("content.xml"))
    for table in root.findall(".//table:table", NS):
        if table.attrib.get(f"{{{NS['table']}}}name") != wanted:
            continue
        rows = []
        for row in table.findall("table:table-row", NS):
            vals = []
            for cell in row.findall("table:table-cell", NS):
                value = cell_text(cell)
                repeat = int(cell.attrib.get(f"{{{NS['table']}}}number-columns-repeated", "1"))
                vals.extend([value] * min(repeat, 30))
            while vals and not vals[-1]:
                vals.pop()
            if vals:
                rows.append(vals)
        if not rows:
            return []
        headers = rows[0]
        result = []
        for vals in rows[1:]:
            if not any(str(v).strip() for v in vals):
                continue
            result.append({h.strip(): (vals[i].strip() if i < len(vals) else "")
                           for i, h in enumerate(headers) if h.strip()})
        return result
    raise ValueError("Foglio 'Versamenti' non trovato nell'ODS")

def norm_date(value):
    s = str(value or "").strip()
    for fmt in ("%d/%m/%y", "%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            pass
    return s

def money(value):
    s = str(value or "").strip().replace("€", "").replace(" ", "")
    if "," in s and "." in s:
        s = s.replace(".", "").replace(",", ".") if s.rfind(",") > s.rfind(".") else s.replace(",", "")
    elif "," in s:
        s = s.replace(",", ".")
    try:
        return round(float(s), 2)
    except ValueError:
        return 0.0

def main():
    ods = Path(sys.argv[1] if len(sys.argv) > 1 else "Cassa_Comune_Partecipanti.ods")
    out = Path(sys.argv[2] if len(sys.argv) > 2 else "dati.json")
    data = json.loads(out.read_text(encoding="utf-8"))
    rows = read_sheet(ods, "Versamenti")
    records = []
    for row in rows:
        name = re.sub(r"\s+", " ", row.get("Partecipante", "").strip())
        amount_raw = row.get("Importo (€)", "")
        if not name and not amount_raw:
            continue
        records.append({
            "data": norm_date(row.get("Data", "")),
            "partecipante": name,
            "importo": money(amount_raw),
            "note": row.get("Note", "").strip()
        })
    records.sort(key=lambda x: x["data"], reverse=True)
    data["versamenti"] = records
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Storico aggiunto: {len(records)} versamenti in {out}")

if __name__ == "__main__":
    main()
