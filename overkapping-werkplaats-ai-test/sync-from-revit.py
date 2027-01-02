#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
sync-from-revit.py · Werkplaats-app Tuinoverkapping Twente

Leest de actuele Revit-export (standaard output-rev8c-4000x3000) en zet alle
orderdata in de werkplaats-app:
  * zaaglijsten.json  – alle geldige zaagregels (lege regels overgeslagen), incl. Part_IDs
  * data.js           – window.ZAAGLIJSTEN (compatibel met de app) + window.ORDER_META
  * qrs.json          – QR-codes per stap + order-QR (opent ?order=TT-...)
  * tekeningen/       – rev8c-bladen W-01..W-13 en E-01..E-04 (PNG)
  * pdf/              – bladen W-01..W-13, E-01..E-04, A4-werkboekje, Elektra A4
  * pdf/Zaaglijst-<maat>-<rev>.pdf – compacte zaaglijst-PDF (gegenereerd)
  * sw.js             – precache-lijst met alle orderdata (offline)

Gebruik:
  python3 sync-from-revit.py [--bron PAD] [--doel PAD] [--revisie rev8c] [--datum 27-12-2026]
"""
import argparse, csv, json, os, re, shutil, sys, glob
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
BASIS_URL = "https://monoshort.github.io/overkapping-werkplaats/"
VERSIE = "werkplaats20261227a"

BLADEN = [
    ("W-01", "Overzicht 3D", "20-blad-W-01-overzicht-3d.png"),
    ("W-02", "Plattegrond", "21-blad-W-02-plattegrond.png"),
    ("W-03", "Fundering", "22-blad-W-03-fundering.png"),
    ("W-04", "Dakconstructie", "23-blad-W-04-dakconstructie.png"),
    ("W-05", "Dakplaten & EPDM", "24-blad-W-05-dakplaten-epdm.png"),
    ("W-06", "Plafondplaten", "25-blad-W-06-plafondplaten.png"),
    ("W-07", "Doorsneden", "26-blad-W-07-doorsneden.png"),
    ("W-08", "HSB-wand achter", "27-blad-W-08-hsb-wand-back.png"),
    ("W-09", "Gevels", "28-blad-W-09-gevels.png"),
    ("W-10", "Details kolommen", "29-blad-W-10-details-kolommen.png"),
    ("W-11", "Details dakrand & schuifpui", "30-blad-W-11-details-dakrand-schuifpui.png"),
    ("W-12", "Elektra", "31-blad-W-12-elektra.png"),
    ("W-13", "Materiaaloverzicht", "32-blad-W-13-materiaaloverzicht.png"),
    ("E-01", "Elektraplan & maatvoering", "33-blad-E-01-elektraplan-maatvoering.png"),
    ("E-02", "3D elektra wand en dak", "34-blad-E-02-3d-elektra-wand-en-dak.png"),
    ("E-03", "Wandelektra hoogtematen", "35-blad-E-03-wandelektra-hoogtematen.png"),
    ("E-04", "Groepenschema Elektramat", "36-blad-E-04-groepenschema-elektramat.png"),
]

# Blad waarop een zaagregel het beste terug te vinden is
def blad_voor(groep, onderdeel):
    o = onderdeel.lower()
    if groep.startswith("Elektra"):
        return "E-01"
    if groep == "Fundering":
        return "W-03"
    if groep == "HSB-Wanden":
        return "W-08"
    if groep == "Bekleding":
        return "W-10" if "pasplank" in o else "W-09"
    if groep == "Plaatwerk":
        return "W-10"
    if groep == "Kolommen":
        return "W-10"
    if groep == "Schuifpuien":
        if re.search(r"looprail|onderprofiel|glasdrager|wiel|loopsysteem", o):
            return "W-11"
        return "W-09"
    if groep == "Dakconstructie":
        return "W-04"
    if groep == "Dakpakket":
        return "W-06" if "plafond" in o else "W-05"
    if groep == "Boei":
        return "W-11"
    if groep == "Zetwerk":
        if "kolom" in o or "sandwich" in o:
            return "W-10"
        return "W-11"
    if groep == "HWA":
        return "W-04" if "uitloop" in o else "W-10"
    return "W-02"

def uiteinden_voor(groep, onderdeel, opm):
    t = (onderdeel + " " + opm).lower()
    if "verstek" in t:
        return "2× verstek 45°"
    if "geschulpt" in t and groep == "Bekleding":
        return "Haaks · veerkant geschulpt"
    if groep.startswith("Elektra"):
        if "kabel" in t:
            return "Op lengte afknippen"
        return "Kant-en-klaar onderdeel"
    if "glas" in t and groep == "Schuifpuien":
        return "Kant-en-klaar (glas)"
    if groep in ("Dakpakket", "Plaatwerk"):
        return "Haaks gezaagd"
    return "Haaks / haaks"

def lees_zaaglijst(pad):
    with open(pad, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f, delimiter=";"))
    geldig = []
    for r in rows:
        if not any((v or "").strip() for v in r.values() if isinstance(v, str)):
            continue
        if not (r.get("Onderdeel") or "").strip():
            continue
        geldig.append(r)
    return geldig

def num(v):
    try:
        x = float(str(v).replace(",", "."))
    except Exception:
        return 0
    return int(x) if x == int(x) else round(x, 2)

def nl(v):
    x = num(v)
    s = ("%d" % x) if isinstance(x, int) else ("%.1f" % x)
    return s.replace(".", ",")

def qr_svg(data, label):
    import qrcode
    qr = qrcode.QRCode(border=2, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(data)
    qr.make(fit=True)
    m = qr.get_matrix()
    n = len(m)
    parts = []
    for y, row in enumerate(m):
        x = 0
        while x < n:
            if row[x]:
                x2 = x
                while x2 < n and row[x2]:
                    x2 += 1
                parts.append("M%d %dh%dv1h-%dz" % (x, y, x2 - x, x2 - x))
                x = x2
            else:
                x += 1
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" shape-rendering="crispEdges" role="img" aria-label="%s">'
            '<rect width="%d" height="%d" fill="#fff"/><path d="%s" fill="#000"/></svg>') % (n, n, label, n, n, "".join(parts))

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONTB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

def maak_zaaglijst_pdf(regels, uit, order_nr, maat, revisie, datum):
    # A4 liggend op 150 dpi
    W, H = 1754, 1240
    f_t = ImageFont.truetype(FONTB, 34)
    f_s = ImageFont.truetype(FONT, 20)
    f_h = ImageFont.truetype(FONTB, 18)
    f_r = ImageFont.truetype(FONT, 17)
    f_rb = ImageFont.truetype(FONTB, 15)
    cols = [("#", 46), ("Groep", 150), ("Onderdeel", 470), ("Part_ID", 440), ("D×B (mm)", 110), ("Lengte (mm)", 120), ("Aantal", 76), ("Uiteinden", 242)]
    per_pagina = 30
    paginas = [regels[i:i + per_pagina] for i in range(0, len(regels), per_pagina)]
    imgs = []
    for pi, blok in enumerate(paginas):
        im = Image.new("RGB", (W, H), "white")
        d = ImageDraw.Draw(im)
        d.text((50, 36), "Zaaglijst %s · Tuinoverkapping Twente" % maat.replace("x", " × "), font=f_t, fill="black")
        d.text((50, 84), "Order %s · %s · %s · %d regels · pagina %d/%d · bron: Revit-export" % (order_nr, revisie, datum, len(regels), pi + 1, len(paginas)), font=f_s, fill="black")
        y = 130
        x = 50
        d.rectangle([50, y, W - 50, y + 32], fill=(225, 235, 228))
        for naam, b in cols:
            d.text((x + 6, y + 6), naam, font=f_h, fill="black")
            x += b
        y += 32
        rh = 33
        start = pi * per_pagina
        for k, r in enumerate(blok):
            if k % 2 == 1:
                d.rectangle([50, y, W - 50, y + rh], fill=(245, 247, 245))
            def kort(tekst, font, breedte):
                if d.textlength(tekst, font=font) <= breedte:
                    return tekst
                while tekst and d.textlength(tekst + "…", font=font) > breedte:
                    tekst = tekst[:-1]
                return tekst.rstrip() + "…"
            ond = kort(r["onderdeel"], f_r, cols[2][1] - 12)
            pid = kort(r["partIds"], f_rb, cols[3][1] - 12)
            grp = kort(r["groep"], f_r, cols[1][1] - 12)
            vals = [str(start + k + 1), grp, ond, pid, nl(r["dikte"]) + "×" + nl(r["breedte"]), nl(r["lengte"]), str(r["aantal"]), r["uiteinden"]]
            x = 50
            for (naam, b), v in zip(cols, vals):
                d.text((x + 6, y + 7), v, font=f_rb if naam == "Part_ID" else f_r, fill="black")
                x += b
            y += rh
        d.line([50, y, W - 50, y], fill="black", width=2)
        tot = sum(r["aantal"] for r in regels)
        d.text((50, H - 50), "Totaal %d stuks · %s · %s · alle maten in mm, netto lengte" % (tot, revisie, order_nr), font=f_s, fill="black")
        imgs.append(im)
    imgs[0].save(uit, save_all=True, append_images=imgs[1:], resolution=150)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bron", default=os.path.join(HIER, "..", "revit", "output-rev8c-4000x3000"))
    ap.add_argument("--doel", default=HIER)
    ap.add_argument("--revisie", default="rev8c")
    ap.add_argument("--datum", default="27-12-2026")
    ap.add_argument("--maat", default="4000x3000")
    a = ap.parse_args()
    bron = os.path.abspath(a.bron)
    doel = os.path.abspath(a.doel)
    rev = a.revisie

    cfg = {}
    for c in glob.glob(os.path.join(bron, "..", "config-*-%s.json" % rev)):
        cfg = json.load(open(c, encoding="utf-8"))
    order_nr = cfg.get("order_nr", "TT-2026-4X3-REV8C")

    csv_pad = os.path.join(bron, "zaaglijst.csv")
    ruw = lees_zaaglijst(csv_pad)
    regels = []
    for i, r in enumerate(ruw):
        g = r["Groep"].strip()
        regels.append({
            "nr": i + 1,
            "groep": g,
            "onderdeel": r["Onderdeel"].strip(),
            "fabrikant": r.get("Fabrikant", "").strip(),
            "materiaal": r.get("Materiaal", "").strip(),
            "dikte": num(r["Dikte (mm)"]),
            "breedte": num(r["Breedte (mm)"]),
            "lengte": num(r["Lengte (mm)"]),
            "aantal": int(num(r["Aantal"])),
            "totaal": num(r["Totaal (m)"]),
            "partIds": r.get("Part_IDs", "").strip(),
            "opmerking": r.get("Opmerking", "").strip(),
            "blad": blad_voor(g, r["Onderdeel"]),
            "uiteinden": uiteinden_voor(g, r["Onderdeel"], r.get("Opmerking", "")),
        })
    elektra = [r for r in regels if r["groep"].startswith("Elektra")]
    wielen = [r for r in regels if "loopsysteem" in r["onderdeel"].lower()]
    fouten = []
    if len(regels) != 82:
        fouten.append("verwacht 82 geldige zaagregels, gevonden %d" % len(regels))
    if len(elektra) != 8:
        fouten.append("verwacht 8 elektraregels, gevonden %d" % len(elektra))
    if not wielen or sum(r["aantal"] for r in wielen) != 21:
        fouten.append("verwacht 21 Deponti-wieltjes")
    if any(not r["partIds"] for r in regels):
        fouten.append("regel zonder Part_ID")
    if fouten:
        print("FOUT: " + "; ".join(fouten), file=sys.stderr)
        sys.exit(1)

    # zaaglijsten.json
    oud = {}
    zp = os.path.join(doel, "zaaglijsten.json")
    if os.path.exists(zp):
        try:
            oud = json.load(open(zp, encoding="utf-8"))
        except Exception:
            oud = {}
    uit = {"revisie": rev, "datum": a.datum, "bron": os.path.basename(bron), "order": order_nr,
           a.maat: regels}
    if "5000x3500" in oud:
        v = oud["5000x3500"]
        uit["5000x3500"] = v
    json.dump(uit, open(zp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # tekeningen
    tek = os.path.join(doel, "tekeningen")
    os.makedirs(tek, exist_ok=True)
    bladen_meta = []
    for code, naam, bestand in BLADEN:
        src = os.path.join(bron, "png", bestand)
        if not os.path.exists(src):
            print("FOUT: blad ontbreekt: " + src, file=sys.stderr); sys.exit(1)
        shutil.copyfile(src, os.path.join(tek, code + ".png"))
        with Image.open(src) as im:
            w, h = im.size
        bladen_meta.append({"code": code, "naam": naam, "src": "tekeningen/%s.png" % code, "w": w, "h": h})

    # pdf's
    pdfd = os.path.join(doel, "pdf")
    os.makedirs(pdfd, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(bron, "pdf", "*.pdf"))):
        m = re.search(r"-([WE]-\d\d)-", os.path.basename(f))
        if m:
            shutil.copyfile(f, os.path.join(pdfd, m.group(1) + ".pdf"))
    boek = "Tuinoverkapping-Twente-Werkboekje-A4-%s-%s.pdf" % (a.maat, rev)
    elek = "Tuinoverkapping-Twente-Elektra-A4-%s-%s.pdf" % (a.maat, rev)
    shutil.copyfile(os.path.join(bron, boek), os.path.join(pdfd, boek))
    shutil.copyfile(os.path.join(bron, elek), os.path.join(pdfd, elek))
    zaagpdf = "Zaaglijst-%s-%s.pdf" % (a.maat, rev)
    maak_zaaglijst_pdf(regels, os.path.join(pdfd, zaagpdf), order_nr, a.maat, rev, a.datum)

    # QR-codes
    qp = os.path.join(doel, "qrs.json")
    qrs = json.load(open(qp, encoding="utf-8")) if os.path.exists(qp) else {}
    order_url = "%s?order=%s&v=%s" % (BASIS_URL, order_nr, VERSIE)
    qrs["order"] = {order_nr: qr_svg(order_url, "Order-QR " + order_nr)}
    qrs["orderUrl"] = {order_nr: order_url}
    json.dump(qrs, open(qp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # data.js (compatibel: arrays per regel + extra velden achteraan)
    def oude_5000():
        p = os.path.join(doel, "data.js")
        if not os.path.exists(p):
            return []
        s = open(p, encoding="utf-8").read()
        m = re.search(r"window\.ZAAGLIJSTEN = (\{.*?\});\n", s, re.S)
        if not m:
            return []
        try:
            return json.loads(m.group(1)).get("5000x3500", [])
        except Exception:
            return []
    z5000 = oude_5000()
    arr = [[r["groep"], r["onderdeel"], r["dikte"], r["breedte"], r["lengte"], r["aantal"], r["totaal"],
            r["partIds"], r["opmerking"], r["blad"], r["uiteinden"], r["fabrikant"]] for r in regels]
    meta = {
        "revisie": rev, "datum": a.datum, "versie": VERSIE,
        "orders": {
            order_nr: {"maat": a.maat, "label": "4000 × 3000 mm", "revisie": rev, "datum": a.datum, "url": order_url},
            "TT-5000x3500": {"maat": "5000x3500", "label": "5000 × 3500 mm", "revisie": "voorbeeld", "datum": "", "url": BASIS_URL + "?order=TT-5000x3500&v=" + VERSIE}
        },
        "standaardOrder": order_nr,
        "bladen": bladen_meta,
        "pdf": {"werkboekje": "pdf/" + boek, "elektra": "pdf/" + elek, "zaaglijst": "pdf/" + zaagpdf},
        "aantalRegels": len(regels), "aantalElektra": len(elektra)
    }
    with open(os.path.join(doel, "data.js"), "w", encoding="utf-8") as f:
        f.write("/* Gegenereerd door sync-from-revit.py uit %s · %s · %s */\n" % (os.path.basename(bron), rev, a.datum))
        f.write("window.ZAAGLIJSTEN = " + json.dumps({a.maat: arr, "5000x3500": z5000}, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("window.ORDER_META = " + json.dumps(meta, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("window.QR_SVG = " + json.dumps({k: v for k, v in qrs.items() if k in [str(i) for i in range(1, 8)]}, ensure_ascii=False) + ";\n")
        f.write("window.ORDER_QR = " + json.dumps(qrs["order"], ensure_ascii=False) + ";\n")

    # sw.js precache
    bestanden = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"]
    for naam in ["style.css", "data.js", "revit-drawings.js", "revit-drawings-1.js", "revit-drawings-2.js", "app.js",
                 "pdf-werkboekje-1.js", "pdf-werkboekje-2.js", "pdf-werkboekje-3.js", "pdf-elektra.js", "pdf-zaaglijst.js"]:
        bestanden.append("./%s?v=%s" % (naam, VERSIE))
    bestanden += ["./zaaglijsten.json", "./qrs.json"]
    sw = """/* Werkplaatsgids offline-cache · Tuinoverkapping Twente · %s · gegenereerd door sync-from-revit.py */
var CACHE = "werkplaats-%s-%s-text1";
var CORE = %s;
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all(CORE.map(function (u) {
      return cache.add(new Request(u, { cache: "reload" })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("werkplaats-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (hit) { return hit || caches.match("./"); });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
""" % (rev, VERSIE, rev, json.dumps(bestanden, indent=2))
    open(os.path.join(doel, "sw.js"), "w", encoding="utf-8").write(sw)

    print("OK %s · order %s · %d zaagregels (%d elektra) · %d bladen · PDF: %s, %s, %s · %d precache-bestanden" % (
        rev, order_nr, len(regels), len(elektra), len(bladen_meta), boek, elek, zaagpdf, len(bestanden)))

if __name__ == "__main__":
    main()
