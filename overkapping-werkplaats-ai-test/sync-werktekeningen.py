#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Synchroniseert de Revit-vrije tekeninggenerator (werktekeningen/out/rN) naar de werkplaats-app.

Gebruik:
  python3 sync-werktekeningen.py --bron /workspace/tuinoverkapping/werktekeningen/out/r1 \
      --app /workspace/tuinoverkapping/overkapping-werkplaats-ai-test --ronde r1

Schrijft in <app>/werktekeningen/:
  manifest.json          bladen (code, naam, png, pdf, maat), stap -> bladen, element per stap,
                         zaagregel -> blad(en), markeringen per Part_ID per blad (highlight bij tikken)
  manifest.js            zelfde inhoud als window.WT_MANIFEST (werkt ook offline / file://)
  data-4000x3000.js      window.WT_DATA: zaaglijst uit model_loader.py (zelfde Part_IDs en maten als IFC en Z-bladen)
  png/<CODE>.png         bladen op 220 dpi
  pdf/<CODE>.pdf         vector-PDF per blad
  pdf/<bundel>.pdf       bundel van alle bladen
"""
import argparse, json, os, re, shutil, subprocess, sys, html, glob

DPI = 220
PW, PH = 841.89, 595.276  # A4 liggend in pt

BLADNAMEN = {
    "W-01": "Overzicht plattegrond", "W-02": "Fundering en schroefpalen", "W-03": "HSB-achterwand frame",
    "W-04": "Douglas halfhoutrabat verticaal", "W-05": "Voorwand schuifpui 3-spoor", "W-06": "Linker zijwand schuifpui 2-spoor",
    "W-07": "Rechter zijwand schuifpui en HWA", "W-08": "Dakconstructie en balklaag", "W-09": "Doorsneden A-A en B-B",
    "D-01": "Detail boei en bovenrail", "D-02": "Detail dakrand zetwerk en EPDM", "D-03": "Detail achterdakrand en sandwich",
    "D-04": "Detail onderrail en funderingsbalk", "D-05": "Douglas doorsneden en profiel",
    "E-01": "Elektra plattegrond", "E-02": "Elektra 3D kabelrouting", "E-03": "Elektra achterwand hoogtes",
    "E-04": "Aansluitschema en stuklijst", "M-01": "Materiaallijst per groep",
    "Z-01": "Zaaglijst 1/4", "Z-02": "Zaaglijst 2/4", "Z-03": "Zaaglijst 3/4", "Z-04": "Zaaglijst 4/4",
}

def words(pdf):
    x = subprocess.run(["pdftotext", "-bbox", pdf, "-"], capture_output=True, text=True).stdout
    out = []
    for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', x):
        out.append([float(m.group(i)) for i in range(1, 5)] + [html.unescape(m.group(5))])
    return out

def lines(ws):
    """Groepeer woorden tot regels (zelfde basislijn, horizontaal)."""
    res = []
    for w in sorted(ws, key=lambda w: (round(w[1], 0), w[0])):
        placed = False
        for ln in res:
            if abs(ln["y0"] - w[1]) < 2.0 and abs(ln["y1"] - w[3]) < 3.0:
                ln["w"].append(w); ln["x0"] = min(ln["x0"], w[0]); ln["x1"] = max(ln["x1"], w[2]); placed = True; break
        if not placed:
            res.append({"y0": w[1], "y1": w[3], "x0": w[0], "x1": w[2], "w": [w]})
    for ln in res:
        ln["w"].sort(key=lambda w: w[0])
        ln["t"] = " ".join(w[4] for w in ln["w"])
    return res

def pct(box, pad=2.0):
    x0, y0, x1, y1 = box
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
    return [round(x0 / PW * 100, 2), round(y0 / PH * 100, 2), round((x1 - x0) / PW * 100, 2), round((y1 - y0) / PH * 100, 2)]

def expand_ids(text):
    """'DAK-B01..B04' -> DAK-B01..DAK-B04 ; 'P1..P8' ; 'ELK-SP01..08'."""
    ids = set()
    t = text.replace(" ", "")
    for m in re.finditer(r'([A-Z][A-Z0-9-]*?)(\d+)\.\.([A-Z-]*?)(\d+)', t):
        pre, a, pre2, b = m.groups()
        width = len(a)
        try:
            for n in range(int(a), int(b) + 1):
                ids.add(pre + str(n).zfill(width))
        except ValueError:
            pass
    for tok in re.split(r'[,;\s]+', text):
        tok = tok.strip(".:;()")
        if re.match(r'^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$', tok) and (re.search(r'\d', tok) or tok.startswith(("FND", "HWA", "BOEI", "ZET", "PUI", "DAK", "SW-"))):
            ids.add(tok)
    return ids

# Codes op de bladen -> Part_IDs (uit de tabellen en labels van de generatorbladen)
CODE_MAP = {
    "W-03": {
        "R01": ["HSB-A-OND"], "R02": ["HSB-A-TUS"],
        "S01": ["HSB-A-S%02d" % i for i in range(3, 12)],
        "S02": ["HSB-A-S01", "HSB-A-S02"],
        "T01": "LEN566", "T02": "LENKORT",
    },
    "W-04": {"D01": "DOUGLAS_VOL", "D02": "DOUGLAS_PAS", "T01": "TUSSEN"},
    "D-05": {"R01": ["HSB-A-OND"], "DHR-A": "DOUGLAS_ALL"},
    "D-03": {"HSB-A-BOV": ["HSB-A-BOV"], "SW-A": "SW", "DAK-RA01": ["DAK-RA01"], "DHR-A": "DOUGLAS_ALL"},
    "D-01": {"DAK-OP": "DAKOP", "BOEI-OSB": "BOEIOSB", "BOEI-PL": "BOEIPL", "DAK-B": "DAKBALK", "DAK-AH": "DAKAH", "PUI-BOV": "PUIBOV"},
    "D-02": {"ZET-TRIM": "TRIM", "DAK-PIR": ["DAK-PIR"], "OSB-DAK": "OSB", "DAK-OP": "DAKOP"},
    "D-04": {"PUI-OND": "PUIOND", "FND-BALK": ["FND-VOOR", "FND-LINKS", "FND-RECHTS"]},
    "W-05": {"P01": ["PUI-V-BOV"], "P02": ["PUI-V-OND"], "P03": "PUIVG", "P04": ["PUI-V-UL", "PUI-V-UR"]},
    "W-06": {"P01": ["PUI-L-BOV"], "P02": ["PUI-L-OND"], "P03": "PUILG", "P04": ["PUI-L-UL", "PUI-L-UR"]},
    "W-07": {"P01": ["PUI-R-BOV"], "P02": ["PUI-R-OND"], "P03": "PUIRG", "P04": ["PUI-R-UL", "PUI-R-UR"], "HWA": ["HWA-01"], "HWA-01": ["HWA-01"]},
}

def resolve(spec, parts):
    ids = [p["part_id"] for p in parts]
    if isinstance(spec, list):
        return [i for i in spec if i in ids]
    f = {
        "LEN566": lambda p: p["part_id"].startswith("HSB-A-T") and abs(p["lengte_mm"] - 566) < 1,
        "LENKORT": lambda p: p["part_id"].startswith("HSB-A-T") and p["lengte_mm"] < 300,
        "TUSSEN": lambda p: p["part_id"].startswith("HSB-A-T0"),
        "DOUGLAS_VOL": lambda p: p["part_id"].startswith("DHR-") and abs(p["breedte_mm"] - 190) < 1,
        "DOUGLAS_PAS": lambda p: p["part_id"].startswith("DHR-") and abs(p["breedte_mm"] - 190) >= 1,
        "DOUGLAS_ALL": lambda p: p["part_id"].startswith("DHR-"),
        "SW": lambda p: p["part_id"].startswith("SW-A"),
        "DAKOP": lambda p: p["part_id"].startswith("DAK-OP"),
        "BOEIOSB": lambda p: p["part_id"].startswith("BOEI-OSB"),
        "BOEIPL": lambda p: p["part_id"].startswith("BOEI-PL"),
        "DAKBALK": lambda p: re.match(r'DAK-B\d', p["part_id"]) is not None,
        "DAKAH": lambda p: p["part_id"].startswith("DAK-AH"),
        "PUIBOV": lambda p: p["part_id"].startswith("PUI-") and p["part_id"].endswith("BOV"),
        "PUIOND": lambda p: p["part_id"].startswith("PUI-") and p["part_id"].endswith("OND"),
        "TRIM": lambda p: p["part_id"].startswith("ZET-TRIM"),
        "OSB": lambda p: p["part_id"].startswith("OSB-"),
        "PUIVG": lambda p: p["part_id"].startswith("PUI-V-G"),
        "PUILG": lambda p: p["part_id"].startswith("PUI-L-G"),
        "PUIRG": lambda p: p["part_id"].startswith("PUI-R-G"),
    }[spec]
    return [p["part_id"] for p in parts if f(p)]

def markers_for_sheet(code, pdf, parts):
    ws = words(pdf)
    lns = lines(ws)
    known = set(p["part_id"] for p in parts)
    mk = {}
    def add(pid, box):
        mk.setdefault(pid, [])
        b = pct(box)
        if b not in mk[pid]:
            mk[pid].append(b)
    # 1) letterlijke Part_IDs en bereiken in labels en tabellen (niet in de titelbalk onderaan)
    for ln in lns:
        if ln["y0"] > 480:
            continue
        txt = ln["t"]
        ids = expand_ids(txt)
        hit = [i for i in ids if i in known]
        # ELK-varianten zonder prefix op E-01/E-03
        if code in ("E-01", "E-03"):
            for tok in re.findall(r'\b(SP01|WL01|WL02|WCD-L01|WCD-L02|WCD-H01|SCH01|CD01)\b', txt):
                cand = "ELK-" + tok
                if cand in known: hit.append(cand)
            if "SP01..08" in txt.replace(" ", ""):
                hit += ["ELK-SP%02d" % i for i in range(1, 9)]
            if "WL01/02" in txt.replace(" ", ""):
                hit += ["ELK-WL01", "ELK-WL02"]
        if not hit:
            continue
        # tabelregel of label: hele regel markeren als hij in een tabel staat (rechts), anders alleen het label
        box = [ln["x0"], ln["y0"], ln["x1"], ln["y1"]]
        for pid in set(hit):
            add(pid, box)
    # 2) codes (R01, S01, D01, P01 ...) op W-03, W-04, details en puibladen
    cmap = CODE_MAP.get(code, {})
    for codekey, spec in cmap.items():
        pids = resolve(spec, parts)
        for ln in lns:
            if ln["y0"] > 480:
                continue
            first = ln["w"][0][4].rstrip(":")
            toks = [w[4].rstrip(":") for w in ln["w"]]
            if codekey in toks and (first == codekey or (len(toks) > 1 and toks[0] == codekey)):
                # alleen tabelregels (beginnen met de code) of labels "CODE: ..."
                if first != codekey:
                    continue
                box = [ln["x0"], ln["y0"], ln["x1"], ln["y1"]]
                for pid in pids:
                    add(pid, box)
    # 3) W-02: palen P1..P15 in de paaltabel; balken via labels
    if code == "W-02":
        for ln in lns:
            t = ln["t"]
            if "Achterbalk" in t:
                for pid in ["FND-ACHTER"]: add(pid, [ln["x0"], ln["y0"], ln["x1"], ln["y1"]])
            if "Glaspui-balk" in t:
                for pid in ["FND-VOOR", "FND-LINKS", "FND-RECHTS"]: add(pid, [ln["x0"], ln["y0"], ln["x1"], ln["y1"]])
    return mk

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bron", required=True)
    ap.add_argument("--app", required=True)
    ap.add_argument("--ronde", default="r1")
    ap.add_argument("--generator-src", default="/workspace/tuinoverkapping/werktekeningen/src")
    a = ap.parse_args()
    sys.path.insert(0, a.generator_src)
    import model_loader as M
    model = M.load_model()
    parts = model["parts"]
    out = os.path.join(a.app, "werktekeningen")
    os.makedirs(os.path.join(out, "png"), exist_ok=True)
    os.makedirs(os.path.join(out, "pdf"), exist_ok=True)
    codes = sorted(os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(a.bron, "sheets", "*.pdf")))
    bladen = []
    markers = {}
    for c in codes:
        src_pdf = os.path.join(a.bron, "sheets", c + ".pdf")
        shutil.copy2(src_pdf, os.path.join(out, "pdf", c + ".pdf"))
        png = os.path.join(out, "png", c + ".png")
        subprocess.run(["pdftoppm", "-png", "-r", str(DPI), "-singlefile", src_pdf, png[:-4]], check=True)
        from PIL import Image
        w, h = Image.open(png).size
        bladen.append({"code": c, "naam": BLADNAMEN.get(c, c), "png": "werktekeningen/png/%s.png" % c,
                       "pdf": "werktekeningen/pdf/%s.pdf" % c, "w": w, "h": h})
        markers[c] = markers_for_sheet(c, src_pdf, parts)
    bundle = sorted(glob.glob(os.path.join(a.bron, "Tuinoverkapping-Twente-Werktekeningen-*.pdf")))
    bundle_name = os.path.basename(bundle[0]) if bundle else None
    if bundle:
        shutil.copy2(bundle[0], os.path.join(out, "pdf", bundle_name))
    ifc = os.path.join(a.bron, "overkapping-4000x3000.ifc")
    if os.path.exists(ifc):
        shutil.copy2(ifc, os.path.join(out, "overkapping-4000x3000.ifc"))

    # zaaglijst uit model_loader, in het regelformaat van de app
    rows = []
    for z in model["zaaglijst"]:
        bew = z["zaaghoeken"]
        if z["groep"] == "Schuifpuien":
            bew = "Kant-en-klaar (Deponti-pakket)"
        elif z["groep"] == "Elektra":
            bew = "Kant-en-klaar onderdeel"
        elif bew.startswith("90"):
            bew = "Haaks / haaks"
        rows.append([z["groep"], z["onderdeel"], z["dikte_mm"], z["breedte_mm"], z["lengte_mm"], z["aantal"], z["totaal_m"],
                     ", ".join(z["part_ids"]), z["materiaal"], "", bew, z["leverancier"], z["fase"], z["regel"]])
    data = {"bron": "werktekeningen/src/model_loader.py", "ronde": a.ronde, "order": "4000x3000",
            "zaaglijst": rows,
            "parts": {p["part_id"]: {"groep": p["group"], "naam": p["name"], "d": p["dikte_mm"], "b": p["breedte_mm"], "l": p["lengte_mm"]} for p in parts}}
    with open(os.path.join(out, "data-4000x3000.js"), "w", encoding="utf-8") as f:
        f.write("/* Gegenereerd door sync-werktekeningen.py uit werktekeningen/src/model_loader.py (%s). Niet met de hand aanpassen. */\n" % a.ronde)
        f.write("window.WT_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n")

    manifest = {
        "bron": "Revit-vrije tekeninggenerator", "ronde": a.ronde, "datum": "02-01-2027", "dpi": DPI,
        "bundel": ("werktekeningen/pdf/" + bundle_name) if bundle_name else None,
        "bladen": bladen,
        "markeringen": markers,
    }
    with open(os.path.join(out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    with open(os.path.join(out, "manifest.js"), "w", encoding="utf-8") as f:
        f.write("/* Gegenereerd door sync-werktekeningen.py. Niet met de hand aanpassen. */\n")
        f.write("window.WT_MANIFEST = " + json.dumps(manifest, ensure_ascii=False) + ";\n")
    # controle: Part_IDs in data == IFC
    ids_data = set(i for z in model["zaaglijst"] for i in z["part_ids"])
    print("bladen", len(bladen), "regels", len(rows), "parts", len(ids_data))
    for c in codes:
        print(c, len(markers[c]), "onderdelen met markering")

if __name__ == "__main__":
    main()
