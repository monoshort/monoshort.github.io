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
  data-4000x3000.js      window.WT_DATA: zaaglijst uit het IFC-bestand van de gekozen ronde (zelfde Part_IDs en maten als IFC en Z-bladen)
  png/<CODE>.png         PNG-bladen van de generator (200 dpi in r2)
  pdf/<CODE>.pdf         vector-PDF per blad
  pdf/<bundel>.pdf       bundel van alle bladen
"""
import argparse, json, os, re, shutil, subprocess, sys, html, glob

DPI = 220
PW, PH = 841.89, 595.276  # A4 liggend in pt

BLADNAMEN = {
    "W-01": "Overzicht plattegrond", "W-02": "Fundering en schroefpalen", "W-03": "HSB-achterwand frame",
    "W-04": "Douglas halfhoutrabat verticaal", "W-05": "Voorwand schuifpui 4-spoor", "W-06": "HSB-linkerwand frame",
    "W-07": "Rechter zijwand schuifpui 3-spoor en HWA", "W-08": "Dakconstructie en balklaag", "W-09": "Doorsneden A-A en B-B",
    "D-01": "Detail boei en bovenrail", "D-02": "Detail dakrand zetwerk en EPDM", "D-03": "Detail achterdakrand en sandwich",
    "D-04": "Detail onderrail en funderingsbalk", "D-05": "Douglas doorsneden en profiel",
    "D-06": "Hoekdetails LV en RV", "D-07": "Hoekdetails LA en RA met HWA",
    "E-01": "Elektra plattegrond", "E-02": "Elektra 3D kabelrouting", "E-03": "Elektra achterwand hoogtes",
    "E-04": "Aansluitschema en stuklijst", "M-01": "Materiaallijst per groep",
    "Z-01": "Zaaglijst", "Z-02": "Zaaglijst", "Z-03": "Zaaglijst", "Z-04": "Zaaglijst",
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

# Codes op de bladen -> Part_IDs
def _sel(parts, fn):
    return [p["part_id"] for p in parts if fn(p)]

def code_map(code, parts):
    S = lambda fn: _sel(parts, fn)
    pre = lambda *xs: S(lambda p: p["part_id"].startswith(xs))
    one = lambda *xs: [p["part_id"] for p in parts if p["part_id"] in xs]
    tus = lambda n: S(lambda p: re.match(r"HSB-A-T\d", p["part_id"]) and abs(p["lengte_mm"]-n)<1)
    short = S(lambda p: re.match(r"HSB-A-T\d", p["part_id"]) and p["lengte_mm"]<300)
    dhr=pre("DHR-")
    m={}
    if code=="W-03":
        m={"R01":one("HSB-A-OND"),"R02":one("HSB-A-TUS"),
           "S01-11":pre("HSB-A-S"),"S01..S11":pre("HSB-A-S"),
           "S02+03":one("HSB-A-S02","HSB-A-S03"),"S09+10":one("HSB-A-S09","HSB-A-S10"),
           "T01":tus(566),"T02":tus(231),"T03":tus(230),"T04":tus(225)}
    elif code=="W-04":
        m={"P01":one("DHR-A-P01"),"P02-19":["DHR-A-P%02d"%i for i in range(2,20) if "DHR-A-P%02d"%i in dhr],
           "P20":one("DHR-A-P20"),"D01":S(lambda p:p["part_id"].startswith("DHR-") and abs(p["breedte_mm"]-190)<1),
           "D02":S(lambda p:p["part_id"].startswith("DHR-") and abs(p["breedte_mm"]-190)>=1)}
    elif code=="D-05":
        m={"R01":one("HSB-A-OND"),"DHR-A":dhr}
    elif code=="D-03":
        m={"R02":one("HSB-A-TUS"),"SW-A":pre("SW-A"),"DHR-A":dhr}
    elif code=="D-01":
        m={"DAK-OP":pre("DAK-OP"),"BOEI-OSB":pre("BOEI-OSB"),"BOEI-PL":pre("BOEI-PL"),
           "DAK-AH":pre("DAK-AH-VOOR"),"PUI-BOV":one("PUI-V-BOV")}
    elif code=="D-02":
        m={"ZET-TRIM":pre("ZET-TRIM"),"OSB-DAK":S(lambda p:re.match(r"OSB-\d",p["part_id"])),"DAK-OP":one("DAK-OP-VOOR")}
    elif code=="D-04":
        m={"PUI-OND":one("PUI-V-OND"),"FND-BALK":one("FND-VOOR","FND-LINKS","FND-RECHTS")}
    elif code in ("W-05","W-06","W-07"):
        k={"W-05":"V","W-06":"L","W-07":"R"}[code]
        P="PUI-"+k+"-"
        m={"BOV":one(P+"BOV"),"OND":one(P+"OND"),"GLS":pre(P+"G"),"ZIJ":one(P+"UL",P+"UR"),
           "P01":one(P+"BOV"),"P02":one(P+"OND"),"P03":pre(P+"G"),"P04":one(P+"UL",P+"UR")}
        if code=="W-07": m["HWA"]=one("HWA-01")
    elif code in ("E-01","E-03","E-04"):
        m={"SP01-08":pre("ELK-SP"),"WL01-02":pre("ELK-WL"),"WL01/02":pre("ELK-WL"),
           "WCD":pre("ELK-WCD"),"ELK-WCD":pre("ELK-WCD"),"SCH":one("ELK-SCH01")}
        for x in parts:
            if x["part_id"].startswith("ELK-"):
                m[x["part_id"][4:]]=[x["part_id"]]
    return m

def segments(ws):
    """Regels opsplitsen waar een grote horizontale witruimte tussen tekening en tabel zit."""
    out=[]
    for ln in lines(ws):
        cur=[]
        for w in ln["w"]:
            if cur and w[0]-cur[-1][2]>14:
                out.append(cur);cur=[]
            cur.append(w)
        if cur: out.append(cur)
    return [{"w":g,"x0":min(w[0] for w in g),"x1":max(w[2] for w in g),
             "y0":min(w[1] for w in g),"y1":max(w[3] for w in g),"t":" ".join(w[4] for w in g)} for g in out]

def markers_for_sheet(code, pdf, parts):
    ws=words(pdf)
    segs=segments(ws)
    known=set(p["part_id"] for p in parts)
    mk={}
    def add(pid,box):
        if pid not in known:return
        b=pct(box,pad=1.5)
        mk.setdefault(pid,[])
        if b not in mk[pid]:mk[pid].append(b)

    foot=min([w[1] for w in ws if w[4].startswith("WERKPLAATSINSTRUCTIES")] or [480])
    cmap=code_map(code,parts)
    if code.startswith("Z-"):
        # Z-blad: elke tabelrij hoort bij de Part_IDs in die rij.
        for z in read_z_tables(pdf):
            ids=z_ids(z["Part_IDs"])
            for pid in ids:
                add(pid,z["box"])
        return mk

    for ln in segs:
        if ln["y0"]<60 or ln["y0"]>=foot-2:continue
        box=[ln["x0"],ln["y0"],ln["x1"],ln["y1"]]
        t=ln["t"]
        if ln["x0"]>PW*.55:
            code0=ln["w"][0][4].rstrip(":")
            if code0 in cmap or code0 in known:
                for other in sorted(segs,key=lambda q:q["x0"]):
                    if abs(other["y0"]-ln["y0"])<3 and other["x0"]>=box[2]-1 and other["x0"]-box[2]<65:
                        box[2]=other["x1"]

        for pid in expand_ids(t):
            if pid in known:add(pid,box)
        for w in ln["w"]:
            tok=w[4].strip().rstrip(":;,")
            tok=tok.strip("()")
            hits=[]
            if tok in known:hits.append(tok)
            if tok in cmap:hits+=cmap[tok]
            for pid in hits:add(pid,box)
        if code=="W-02":
            extra=[]
            if "Achterbalk" in t:extra=["FND-ACHTER"]
            elif "Alu balk" in t:extra=["FND-VOOR","FND-LINKS","FND-RECHTS"]
            elif "Tussenpalen" in t:extra=["P%d"%i for i in range(9,16)]
            elif "Hoekpalen" in t:extra=["P%d"%i for i in range(1,9)]
            for pid in extra:add(pid,box)
        if code=="W-01" and "Kolom 285" in t:
            for p in parts:
                if p["group"]=="Kolommen":add(p["part_id"],box)
        low=t.lower()
        extra=[]
        if code=="D-01":
            if low.startswith("panlatten"):extra=[p["part_id"] for p in parts if "boei-panlat" in p["name"].lower()]
            elif "okoume" in low:extra=[p["part_id"] for p in parts if p["part_id"].startswith("PLAF-")]
        elif code=="D-05":
            if "douglas" in low and t.startswith("3."):extra=[p["part_id"] for p in parts if p["part_id"].startswith("DHR-")]
            elif low.startswith("1. sandwichpaneel"):extra=[p["part_id"] for p in parts if p["part_id"].startswith("SW-A")]
        elif code=="D-02" and low.startswith("epdm"):
            extra=["EPDM-OP-VOOR","EPDM-TOP-VOOR"]
        for pid in extra:add(pid,box)
    return mk

def z_ids(text):
    text=text.strip()
    m=re.fullmatch(r"(.+?)(\d+)\s+t/m\s+(.+?)(\d+)\s*\((\d+)×\)",text)
    if m and m.group(1)==m.group(3):
        return [m.group(1)+str(n).zfill(len(m.group(2))) for n in range(int(m.group(2)),int(m.group(4))+1)]
    return [x.strip() for x in text.split(",") if x.strip()]

def hline_groups(arr, frac=.65, threshold=225):
    import numpy as np
    H,W=arr.shape
    out=[]
    for y in np.where((arr<threshold).sum(axis=1)>W*frac)[0]:
        y=int(y)
        if out and y-out[-1][-1]<=3:out[-1].append(y)
        else:out.append([y])
    return [sum(g)/len(g) for g in out]

def expand_z_ids(text):
    out=[]
    for token in [x.strip() for x in text.split(",") if x.strip()]:
        m=re.fullmatch(r"(.+?)(\d+)\s+t/m\s+(.*?)(\d+)(?:\s*\((\d+)×\))?",token)
        if m:
            a,n1,b,n2,_=m.groups()
            # Het einde is volledig (DAK-B04) of verkort (B04).
            if b and not a.endswith(b):
                out.append(token);continue
            out += [a+str(n).zfill(len(n1)) for n in range(int(n1),int(n2)+1)]
        else:out.append(token)
    return out

def read_z_tables(pdf,image=None):
    ws=words(pdf)
    if not any(w[4]=="Flens" and w[1]<150 for w in ws):
        return read_z_tables_oud(pdf,image)
    import io,numpy as np
    from PIL import Image
    hy=[w for w in ws if w[4]=="Part_IDs" and w[1]<150][0]
    if image is None:
        raw=subprocess.run(["pdftoppm","-gray","-png","-r","72","-singlefile",pdf],capture_output=True,check=True).stdout
        image=Image.open(io.BytesIO(raw))
    arr=np.array(image.convert("L"));H,W=arr.shape
    foot=min([w[1] for w in ws if w[4].startswith(("Bladtotaal","WERKPLAATSINSTRUCTIES")) and w[1]>hy[1]] or [480])
    ys=[y*PH/H for y in hline_groups(arr)]
    ys=[y for y in ys if hy[1]-30<=y<=foot]
    header=[y for y in ys if y<=hy[1]]
    data_y=[y for y in ys if y>hy[1]]
    if not header or len(data_y)<2:raise ValueError("Tabelraster niet gevonden in "+pdf)
    # detecteer de verticale lijnen in de kopregel
    y0=int((header[-1]+3)/PH*H);y1=int((data_y[0]-3)/PH*H)
    cnt=(arr[y0:y1]<225).sum(axis=0)
    groups=[]
    for x in np.where(cnt>(y1-y0)*.7)[0]:
        x=int(x)
        if groups and x-groups[-1][-1]<=3:groups[-1].append(x)
        else:groups.append([x])
    vx=[sum(g)/len(g)*PW/W for g in groups]
    names=["#","Groep","Onderdeel","D×B","Flens","L","St","Status","Part_IDs"]
    cols=None
    for i in range(len(vx)-9):
        cand=vx[i:i+10]
        ok=True
        for j,n in enumerate(names):
            key="Part_IDs" if n=="Part_IDs" else n
            if not any(w[4]==key and abs(w[1]-hy[1])<3 and cand[j]<=(w[0]+w[2])/2<=cand[j+1] for w in ws):
                ok=False;break
        if ok:
            cols=cand;break
    if cols is None:raise ValueError("Kolommen niet gevonden in "+pdf+" "+str([round(v,1) for v in vx]))
    res=[]
    for a,b in zip(data_y,data_y[1:]):
        band=[w for w in ws if a<=(w[1]+w[3])/2<b and cols[0]<=(w[0]+w[2])/2<=cols[-1]]
        rec={}
        for j,n in enumerate(names):
            cw=[w for w in band if cols[j]<=(w[0]+w[2])/2<=cols[j+1]]
            rec[n]=" ".join(l["t"] for l in sorted(lines(cw),key=lambda l:l["y0"]))
        if re.fullmatch(r"\d+",rec["#"].strip()):
            rec["box"]=[cols[0],a,cols[-1],b]
            rec["sheet"]=os.path.splitext(os.path.basename(pdf))[0]
            rec["nieuw"]=True
            res.append(rec)
    return res

def read_z_tables_oud(pdf, image=None):
    import io, numpy as np
    from PIL import Image
    ws=words(pdf)
    heads={}
    for w in ws:
        if w[4] in ("#","Fase","Groep","Onderdeel","D×B","L","St","Part_IDs") and w[4] not in heads and w[1]<150:
            heads[w[4]]=w[0]
    if len(heads)<8:raise ValueError("Kolomkoppen niet gevonden in "+pdf)
    bottom=min([w[1] for w in ws if w[4].startswith("WERKPLAATSINSTRUCTIES")] or [480])
    hy=[w for w in ws if w[4]=="Part_IDs"][0]
    body=[w for w in ws if w[1]>hy[1]+3 and w[1]<bottom-2]
    if image is None:
        raw=subprocess.run(["pdftoppm","-gray","-png","-r","72","-singlefile",pdf],capture_output=True,check=True).stdout
        image=Image.open(io.BytesIO(raw))
    arr=np.array(image.convert("L"));H,W=arr.shape
    ys=[y*PH/H for y in hline_groups(arr)]
    ys=[y for y in ys if hy[1]-2<=y<=bottom]
    cols=[("#","Fase"),("Fase","Groep"),("Groep","Onderdeel"),("Onderdeel","D×B"),("D×B","L"),("L","St"),("St","Part_IDs"),("Part_IDs",None)]
    res=[]
    for a,b in zip(ys,ys[1:]):
        band=[w for w in body if a<=(w[1]+w[3])/2<b]
        if not band:continue
        rec={}
        for c,n in cols:
            cw=[w for w in band if w[0]>=heads[c]-4 and (n is None or w[0]<heads[n]-4)]
            cw.sort(key=lambda w:(round(w[1]/3),w[0]))
            rec[c]=" ".join(w[4] for w in cw)
        if re.fullmatch(r"\d+",rec["#"].strip()):
            rec["box"]=[min(w[0] for w in band),min(w[1] for w in band),max(w[2] for w in band),max(w[3] for w in band)]
            rec["sheet"]=os.path.splitext(os.path.basename(pdf))[0]
            res.append(rec)
    return res

def crop_regions(png,pdf):
    """Uitsnedes in procenten [x,y,b,h]. Het volledige blad blijft beschikbaar via tikken."""
    import numpy as np
    from PIL import Image
    im=Image.open(png).convert("L")
    a=np.array(im);H,W=a.shape
    ys,xs=np.where(a<200)
    if not len(xs):return {"kader":[0,0,100,100],"uitsnede":[0,0,100,100]}
    def norm(x0,y0,x1,y1,padx=.6,pady=.8):
        x0=max(0,x0/W*100-padx);y0=max(0,y0/H*100-pady)
        x1=min(100,x1/W*100+padx);y1=min(100,y1/H*100+pady)
        return [round(x0,2),round(y0,2),round(x1-x0,2),round(y1-y0,2)]
    fx0,fy0,fx1,fy1=int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max())
    kader=norm(fx0,fy0,fx1,fy1,.3,.4)
    ws=words(pdf)
    hs=hline_groups(a,frac=.6,threshold=180)
    header=[y for y in hs if .06*H<y<.14*H]
    footwords=[w for w in ws if w[4].startswith("WERKPLAATSINSTRUCTIES")]
    fy=footwords[0][1]/PH*H if footwords else .82*H
    footer=[y for y in hs if fy-.04*H<y<=fy+2]
    top=(header[0]+3) if header else fy0+3
    bottom=(footer[-1]-3) if footer else fy-3
    left=fx0+max(8,int(W*.004));right=fx1-max(8,int(W*.004))

    def bbox(x0,y0,x1,y1):
        x0,y0,x1,y1=map(int,[x0,y0,x1,y1])
        yy,xx=np.where(a[y0:y1,x0:x1]<200)
        if not len(xx):return None
        r=norm(x0+int(xx.min()),y0+int(yy.min()),x0+int(xx.max()),y0+int(yy.max()),.4,.5)
        ax=max(r[0],x0/W*100);ay=max(r[1],y0/H*100)
        bx=min(r[0]+r[2],x1/W*100);by=min(r[1]+r[3],y1/H*100)
        return [round(ax,2),round(ay,2),round(bx-ax,2),round(by-ay,2)]

    view=bbox(left,top,right,bottom) or kader

    # De kleine aanzichttitel bovenin (bijv. "W-03 — HSB-FRAME ...") hoeft niet in de uitsnede;
    # de app toont de bladnaam al. Zoek de witruimte direct onder die titel.
    title_lines=[ln for ln in segments(ws) if top<=ln["y0"]/PH*H<=top+.065*H and "—" in ln["t"] and "|" in ln["t"]]
    detail=view
    if title_lines:
        tb=int(max(ln["y1"] for ln in title_lines)/PH*H)+1
        # Alleen de titel weglaten als er direct onder een lege horizontale strook is.
        # Zo wordt nooit tekst of een maatlijn doorgesneden.
        search_end=min(int(bottom),tb+int(.025*H))
        free=[y for y in range(tb,search_end) if not (a[y,int(left):int(right)]<200).any()]
        if free:
            d=bbox(left,free[0],right,bottom)
            if d:detail=d

    notities=[]
    for ln in segments(ws):
        if ln["y0"]/PH*H>=fy-1 and ln["x0"]<W/W*PW*.47 and not ln["t"].startswith(("WERKPLAATSINSTRUCTIES","CONTROLE 100")):
            notities.append((ln["y0"],re.sub(r"^\d+\.\s*","",ln["t"])))
    notities=[t for _,t in sorted(notities)]

    # Zoek een verticale witruimte die de hoofdtekening scheidt van een tabel rechts.
    delen=[]
    dx0=max(left,detail[0]/100*W);dy0=max(top,detail[1]/100*H)
    dx1=min(right,(detail[0]+detail[2])/100*W);dy1=min(bottom,(detail[1]+detail[3])/100*H)
    sub=a[int(dy0):int(dy1),int(dx0):int(dx1)]<200
    gaps=[];st=None
    if sub.size:
        occ=sub.any(axis=0)
        for i,v in enumerate(occ):
            if not v and st is None:st=i
            if v and st is not None:
                if i-st>=.008*W:gaps.append((int(dx0)+st,int(dx0)+i))
                st=None
    candidates=[g for g in gaps if .42*W<(g[0]+g[1])/2<.86*W]
    if candidates and not os.path.basename(pdf).startswith(("Z-","M-")):
        # kies de breedste scheiding
        g=max(candidates,key=lambda g:g[1]-g[0])
        cut=(g[0]+g[1])/2
        l=bbox(left,dy0,cut,bottom);r=bbox(cut,dy0,right,bottom)
        if l and r:delen=[l,r]

    if not delen and not os.path.basename(pdf).startswith(("Z-","M-")):
        # Sommige tabellen grenzen direct aan de tekening. Zoek het tabelkopje rechts.
        heads=[]
        for ln in segments(ws):
            if top<=ln["y0"]/PH*H<=bottom and ln["x0"]>.55*PW and (ln["t"].startswith("Zaaglijst") or ln["t"] in ("Onderdelen","Kenmerk","Posities (mm)","Afschot per balk")):
                heads.append(ln)
        if heads:
            hx=min(ln["x0"] for ln in heads)/PW*W
            # zoek de verticale tabellijn net links van of nabij het kopje
            best=None
            for x in range(int(hx-.025*W),int(hx+.003*W)):
                cnt=int((a[int(top):int(bottom),x]<200).sum())
                if best is None or cnt>best[0]:best=(cnt,x)
            cut=(best[1]-2) if best and best[0]>.08*H else hx-.004*W
            # controleer: de hoofdtekening mag niet doormidden worden gesneden
            col=a[int(dy0):int(dy1),int(cut)]<200
            if col.sum()<max(4,.03*(dy1-dy0)):
                l=bbox(left,dy0,cut,bottom);r=bbox(cut,dy0,right,bottom)
                if l and r:delen=[l,r]

    notes=bbox(left,bottom+4, W*.468, fy1-3)
    return {"kader":kader,"uitsnede":detail,"notities":notities,"delen":delen,"notitievlak":notes}

def tabel_uitsnedes(code,png,pdf,result):
    """Losse tabeluitsnedes voor W-01 (kenmerken) en W-02 (palentabel)."""
    if code not in ("W-01","W-02"):return result
    import numpy as np
    from PIL import Image
    a=np.array(Image.open(png).convert("L"));H,W=a.shape
    ws=words(pdf)
    if code=="W-01":heads=[w for w in ws if w[4] in ("Kenmerk","Onderdeel") and w[0]>PW*.55]
    else:heads=[w for w in ws if w[4]=="Nr" and w[0]>PW*.55 and w[1]<PH*.5]
    if not heads:return result
    hd=heads[0]
    hx=hd[0]/PW*W;hy=(hd[1]+hd[3])/2/PH*H
    # verticale lijnen van de tabel door de kopregel
    y0=max(0,int(hy-3));y1=min(H,int(hy+4))
    dark=(a[y0:y1]<180).all(axis=0)
    def cluster(vals,dist=3):
        gs=[]
        for v in vals:
            v=int(v)
            if gs and v-gs[-1][-1]<=dist:gs[-1].append(v)
            else:gs.append([v])
        return [sum(g)/len(g) for g in gs]
    # Gebruik de langere verticale lijnen naast de kop.
    ya=max(0,int(hd[1]/PH*H)-2);yb=min(H,int(hd[3]/PH*H)+2)
    dark=(a[ya:yb]<180).sum(axis=0)>=max(1,(yb-ya)*.8)
    xs=cluster(np.where(dark)[0])
    left=[x for x in xs if hx-.04*W<=x<=hx]
    right=[x for x in xs if x>hx]
    if not left or not right:return result
    x0=left[-1]
    # volg de linker tabelrand naar boven en beneden
    xi=int(round(x0))
    col=(a[:,max(0,xi-2):xi+3]<180).any(axis=1)
    top=int(hy);bot=int(hy)
    while top>0 and col[max(0,top-4):top].any():top-=1
    while bot<H-1 and col[bot+1:min(H,bot+5)].any():bot+=1
    ysall=np.where((a<180).sum(axis=1)>0)[0]
    # bepaal de rechterrand op de bovenste horizontale tabellijn
    cand=[]
    for y in range(max(0,top-3),min(H,top+12)):
        row=a[y,int(x0):]<180
        if row[:min(10,len(row))].sum()>=6:
            end=int(x0)
            while end<W-1 and (a[max(0,y-1):y+2,end]<180).any():end+=1
            cand.append((end,y))
    if not cand:return result
    x1=max(c[0] for c in cand)
    if x1-x0<.1*W:return result
    rows=cluster(np.where((a[max(0,top):min(H,bot+1),int(x0):int(x1)+1]<180).sum(axis=1)>(x1-x0)*.7)[0]+max(0,top))
    if len(rows)<3:return result
    top,bot=rows[0],rows[-1]
    X=lambda v:v/W*100
    Y=lambda v:v/H*100
    def box(xA,yA,xB,yB,pad=.25):
        return [round(X(xA)-pad,2),round(Y(yA)-pad,2),round(X(xB-xA)+2*pad,2),round(Y(yB-yA)+2*pad,2)]
    result["tabel"]=box(x0,top,x1+1,bot+1)
    if code=="W-02":
        data=rows[1:]
        mid=(len(data)-1)//2
        split=data[mid]
        result["tabel_kop"]=box(x0,top,x1+1,rows[1]+1,0)
        result["tabel_delen"]=[box(x0,rows[1],x1+1,split+1,0),box(x0,split,x1+1,bot+1,0)]
    if code=="W-01":
        # De labels rechtsboven lopen tot boven de tabel. Haal de tabel met een wit vlak weg,
        # zodat de hoofdtekening alle labels volledig toont.
        c=result["uitsnede"]
        cx0=int(c[0]/100*W);cy0=int(c[1]/100*H);cx1=int((c[0]+c[2])/100*W);cy1=int((c[1]+c[3])/100*H)
        sub=a.copy()<200
        sub[max(0,int(top)-3):int(bot)+4,max(0,int(x0)-3):int(x1)+4]=False
        yy,xx=np.where(sub[cy0:cy1,cx0:cx1])
        if len(xx):
            result["hoofd"]=box(cx0+int(xx.min()),cy0+int(yy.min()),cx0+int(xx.max()),cy0+int(yy.max()),.4)
        result["masker"]=[round(X(x0)-.15,2),round(Y(top)-.2,2),round(X(x1-x0)+.4,2),round(Y(bot-top)+.45,2)]
        # r6: titel "Kerngegevens" boven de tabel en het kader rechts horen niet bij de hoofdtekening.
        # Beperk de hoofdtekening tot links van de tabel (labels eindigen daarvoor).
        if "hoofd" in result:
            hx=result["hoofd"]
            rechts=X(x0)-.6
            if hx[0]+hx[2]>rechts:
                hx[2]=round(rechts-hx[0],2)
            sub2=a.copy()<200
            fx0,fy0,fx1,fy1=int(hx[0]/100*W),int(hx[1]/100*H),int((hx[0]+hx[2])/100*W),int((hx[1]+hx[3])/100*H)
            yy,xx=np.where(sub2[fy0:fy1,fx0:fx1])
            if len(xx):
                result["hoofd"]=box(fx0+int(xx.min()),fy0+int(yy.min()),fx0+int(xx.max()),fy0+int(yy.max()),.4)
            # Onder de maatlijnen staat witruimte tot de voettekst; snijd die weg.
            hx=result["hoofd"]
            tx0=int(hx[0]/100*W)+6; tx1=int((hx[0]+hx[2])/100*W)-6
            ty0=int(hx[1]/100*H); ty1=int((hx[1]+hx[3])/100*H)
            blok=(a[ty0:ty1,tx0:tx1]<200).copy()
            vert=blok.mean(axis=0)>.5
            blok[:,vert]=False
            rows=np.where(blok.sum(axis=1)>2)[0]
            if len(rows):
                onder=ty0+int(rows[-1])
                # stop boven de lijn van de voettekst als die in de uitsnede valt
                voet=[y for y in range(ty0+int(rows[-1]), ty0+int(0.5*(ty1-ty0)), -1) if (a[y,tx0:tx1]<200).sum()>0.6*(tx1-tx0)]
                if voet:
                    k=voet[0]
                    eerder=[y for y in rows+ty0 if y<k-3]
                    if len(eerder): onder=int(eerder[-1])
                hx[3]=round(Y(onder)+0.6-hx[1],2)
        result["delen"]=[]
    return result

def read_ifc(path):
    """Lees Pset_TuinoverkappingTwente rechtstreeks uit het IFC-STEP-bestand."""
    text=open(path,encoding="utf-8").read()
    props={}
    for m in re.finditer(r"#(\d+)\s*=\s*IFCPROPERTYSINGLEVALUE\('([^']*)'.*?,\s*IFC\w+\((.*?)\)\s*,\s*\$\s*\)\s*;",text):
        props[m.group(1)]=(m.group(2),m.group(3))
    out={}
    dup=[]
    for m in re.finditer(r"IFCPROPERTYSET\([^;]*?'Pset_TuinoverkappingTwente'[^;]*?\((#\d+(?:\s*,\s*#\d+)*)\)\s*\)\s*;",text):
        ps={}
        for ref in re.findall(r"#(\d+)",m.group(1)):
            if ref in props:
                k,v=props[ref]
                if v.startswith("'") and v.endswith("'"):
                    v=v[1:-1].replace("''","'")
                    v=re.sub(r"\\X2\\([0-9A-Fa-f]+)\\X0\\",lambda q:bytes.fromhex(q.group(1)).decode("utf-16-be"),v)
                    v=re.sub(r"\\X\\([0-9A-Fa-f]{2})",lambda q:chr(int(q.group(1),16)),v)
                ps[k]=v
        pid=ps.get("Part_ID")
        if pid:
            if pid in out:dup.append(pid)
            out[pid]=ps
    return out,dup

def verify_data(src,rows,images=None):
    """Vergelijk de zaaglijst van de app met IFC en alle Z-bladen."""
    ifc,dup=read_ifc(os.path.join(src,"overkapping-4000x3000.ifc"))
    errs=[];rounding=[]
    seen={}
    n=lambda v:float(str(v).replace(",","."))
    for i,r in enumerate(rows):
        ids=[x.strip() for x in str(r[7]).split(",") if x.strip()]
        if len(ids)!=int(r[5]):errs.append("Regel %d: aantal %s, maar %d Part_IDs"%(i+1,r[5],len(ids)))
        for pid in ids:
            if pid in seen:errs.append("Dubbel in app: "+pid)
            seen[pid]=r
            if pid not in ifc:
                errs.append("Niet in IFC: "+pid);continue
            p=ifc[pid]
            for k,v in [("Dikte_mm",r[2]),("Breedte_mm",r[3]),("Lengte_mm",r[4])]:
                if k not in p or abs(n(p[k])-n(v))>.001:errs.append("IFC %s %s: %s != app %s"%(pid,k,p.get(k),v))
            extra=[("Groep",r[0]),("Materiaal",r[8]),("Fase",r[12])]
            if os.path.exists(os.path.join(src,"onderdelenregister.json")) and "Leverancier" in p:
                extra.append(("Leverancier",r[11]))
            for k,v in extra:
                if str(p.get(k))!=str(v):errs.append("IFC %s %s: %s != app %s"%(pid,k,p.get(k),v))
    for pid in ifc:
        if pid not in seen:errs.append("IFC ontbreekt in app: "+pid)
    for pid in dup:errs.append("Dubbel in IFC: "+pid)
    zr={}
    zcodes=sorted(glob.glob(os.path.join(src,"sheets","Z-*.pdf")))
    for zp in zcodes:
        c=os.path.splitext(os.path.basename(zp))[0]
        for z in read_z_tables(zp,(images or {}).get(c)):
            k=int(z["#"])
            if k in zr:errs.append("Z dubbel regel %d"%k)
            zr[k]=z
    normal=lambda v:re.sub(r"\s+"," ",str(v)).strip()
    for i,r in enumerate(rows):
        z=zr.get(i+1)
        if not z:
            errs.append("Z ontbreekt regel %d"%(i+1));continue
        db=z["D×B"].split("×")
        if z.get("nieuw") and len(db)==1 and db[0].startswith(("O","Ø")) and z.get("Flens","").startswith(("O","Ø")):
            db=[db[0][1:],z["Flens"][1:]]
        try:vals=[n(db[0]),n(db[1]),n(z["L"]),n(z["St"])]
        except Exception:
            errs.append("%s regel %d niet leesbaar"%(z["sheet"],i+1));continue
        for label,zv,av in zip(["D","B","L","St"],vals,[n(r[2]),n(r[3]),n(r[4]),n(r[5])]):
            if abs(zv-av)>.001:
                msg="%s regel %d (%s) %s: blad %g, app/IFC %g"%(z["sheet"],i+1,r[1],label,zv,av)
                if label!="St" and zv==round(av):rounding.append(msg)
                else:errs.append(msg)
        ai=[x.strip() for x in str(r[7]).split(",") if x.strip()]
        if (expand_z_ids(z["Part_IDs"]) if z.get("nieuw") else z_ids(z["Part_IDs"]))!=ai:errs.append("%s regel %d: Part_IDs verschillen"%(z["sheet"],i+1))
        fields=[("Onderdeel",r[1]),("Groep",r[0])]
        if not z.get("nieuw"):fields.append(("Fase",r[12]))
        for c,v in fields:
            if normal(z[c])!=normal(v):errs.append("%s regel %d %s: '%s' != '%s'"%(z["sheet"],i+1,c,z[c],v))
    for k in zr:
        if k>len(rows):errs.append("Z extra regel %d"%k)
    return {"ifc":len(ifc),"app":len(seen),"regels":len(rows),"z_bladen":len(zcodes),"z_regels":len(zr),
            "afwijkingen":errs,"afrondingen":rounding}

def annotation_differences(src, rows, parts):
    """Vergelijk de onderdelentabellen op aanzichten met de zaaglijst.
    Dit blokkeert de synchronisatie niet; de verschillen verschijnen in de controlepagina."""
    byid={}
    for r in rows:
        for pid in str(r[7]).split(","):
            byid[pid.strip()]=r
    num=lambda v:float(str(v).replace(",","."))
    fmt=lambda v:("%g"%float(v)).replace(".",",")
    dims=lambda v:"×".join(fmt(x) for x in v)
    out=[]
    for pdf in sorted(glob.glob(os.path.join(src,"sheets","*.pdf"))):
        c=os.path.splitext(os.path.basename(pdf))[0]
        if c.startswith("Z-"):continue
        ws=words(pdf);segs=segments(ws)
        cm=code_map(c,parts)
        tablelines=[]
        for ln in lines(ws):
            rw=[w for w in ln["w"] if w[0]>=PW*.55]
            if rw:tablelines.append({"t":" ".join(w[4] for w in rw),"x0":rw[0][0]})
        for sg in tablelines:
            t=sg["t"]
            m=re.fullmatch(r"([A-Z][A-Z0-9.-]*)\s+(?:[OØø]\s*)?(\d+(?:[.,]\d+)?)\s*[×x]\s*(\d+(?:[.,]\d+)?)(?:\s*[×x]\s*(\d+(?:[.,]\d+)?))?\s+(\d+)",t)
            if not m or m.group(1) not in cm:continue
            # alleen tabellen rechts; geen losse maatvoering
            if sg["x0"] < PW*.55:continue
            ids=cm[m.group(1)]
            if not ids or ids[0] not in byid:continue
            r=byid[ids[0]]
            app=[float(r[2]),float(r[3]),float(r[4])]
            if re.search(r"\s[OØø]",t) and m.group(4) is None:
                sheet=[float(num(m.group(2))),float(num(m.group(2))),float(num(m.group(3)))]
                label="O"+fmt(sheet[0])+"×"+fmt(sheet[2])
            elif m.group(4) is not None:
                sheet=[num(m.group(i)) for i in (2,3,4)]
                label=dims(sheet)
            else:continue
            close=lambda x,y:abs(x-y)<.001 or (x==round(x) and round(y)==x)
            same=close(sheet[2],app[2]) and ((close(sheet[0],app[0]) and close(sheet[1],app[1])) or (close(sheet[0],app[1]) and close(sheet[1],app[0])))
            count=int(m.group(5))
            if not same or count!=len(ids):
                msg="%s %s: blad %s, %d st; app/IFC %s, %d st"%(c,m.group(1),label,count,dims(app),len(ids))
                if msg not in out:out.append(msg)
        full="\n".join(sg["t"] for sg in segs)
        ak=[r for r in rows if "Attema AK1" in str(r[1])]
        if ak and c.startswith("E-"):
            total=sum(int(r[5]) for r in ak)
            for ln in lines(ws):
                m=re.search(r"Attema AK1.*?(?:\s)(\d+)\s*(?:st)?$",ln["t"])
                if m and int(m.group(1))!=total:
                    out.append("%s Attema AK1: blad %s st; app/IFC %d st"%(c,m.group(1),total))
                    break
        if c=="E-04":
            arts={}
            for ln in lines(ws):
                for label in ["dubbele WCD","schakelaar zw."]:
                    if label in ln["t"]:
                        tail=ln["t"].split(label,1)[1]
                        am=re.search(r"\b(\d{6,})\b",tail)
                        if am:arts.setdefault(am.group(1),[]).append(label)
            for art,labels in arts.items():
                if len(labels)>1:
                    out.append("E-04 stopcontact en schakelaar hebben hetzelfde artikelnummer %s"%art)
        if c=="D-05":
            r=byid.get("HSB-A-OND")
            m=re.search(r"onderregel\s+(\d+)[×x](\d+)",full,re.I)
            if r and m:
                d,b=float(m.group(1)),float(m.group(2))
                if sorted([d,b])!=sorted([float(r[2]),float(r[3])]):
                    out.append("D-05 onderregel: blad %s×%s; app/IFC %s×%s"%(fmt(d),fmt(b),fmt(r[2]),fmt(r[3])))
        if c=="E-03":
            for ln in lines(ws):
                m=re.search(r"WCD-H01\s+\d+\s+(\d+)",ln["t"])
                r=byid.get("ELK-WCD-H01")
                if m and r:
                    z=re.search(r"\((\d+)\s*mm\)",str(r[1]))
                    if z and z.group(1)!=m.group(1):
                        out.append("E-03 hoge WCD: blad Z=%s mm; naam in app %s mm"%(m.group(1),z.group(1)))
    return out

def load_saved_model(src, app_out=None):
    """Lees uitsluitend de opgeslagen uitvoer van de gekozen generatorronde.
    Zo kan een later gewijzigde model_loader geen andere ronde in de app zetten."""
    from collections import defaultdict
    path=os.path.join(src,"overkapping-4000x3000.ifc")
    props,dup=read_ifc(path)
    if dup:raise SystemExit("Dubbele Part_IDs in IFC: "+", ".join(dup))
    text=open(path,encoding="utf-8").read()
    def dec(v):
        v=v.replace("''","'")
        v=re.sub(r"\\X2\\([0-9A-Fa-f]+)\\X0\\",lambda m:bytes.fromhex(m.group(1)).decode("utf-16-be"),v)
        return re.sub(r"\\X\\([0-9A-Fa-f]{2})",lambda m:bytes.fromhex(m.group(1)).decode("latin1"),v)
    names={}
    for m in re.finditer(r"#\d+\s*=\s*IFC\w+\('[^']*'\s*,\s*(?:#\d+|\$)\s*,\s*'((?:[^']|'')*)'",text):
        name=dec(m.group(1))
        if " - " in name:
            pid,rest=name.split(" - ",1)
            if pid in props:names[pid]=rest
    def n(v):
        f=float(str(v).replace(",","."))
        return int(f) if f.is_integer() else f
    parts=[]
    for pid,v in props.items():
        if pid not in names:raise SystemExit("IFC-naam ontbreekt voor "+pid)
        parts.append({"part_id":pid,"group":v["Groep"],"name":names[pid],"material":v["Materiaal"],
          "dikte_mm":n(v["Dikte_mm"]),"breedte_mm":n(v["Breedte_mm"]),"lengte_mm":n(v["Lengte_mm"]),
          "zaaghoeken":v["Zaaghoeken"],"fase":v["Fase"],"leverancier":v["Leverancier"]})
    natural=lambda v:[int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)",str(v))]
    grouped=defaultdict(list)
    for q in parts:
        key=tuple(q[k] for k in ("group","name","material","dikte_mm","breedte_mm","lengte_mm","zaaghoeken","fase","leverancier"))
        grouped[key].append(q["part_id"])
    rows=[]
    for idx,(key,ids) in enumerate(sorted(grouped.items(),key=lambda kv:(kv[0][7],kv[0][0],kv[0][1],-kv[0][5])),1):
        g,name,mat,d,b,l,ang,fase,lev=key
        ids=sorted(ids,key=natural)
        rows.append({"regel":idx,"groep":g,"onderdeel":name,"materiaal":mat,"dikte_mm":d,"breedte_mm":b,
          "lengte_mm":l,"zaaghoeken":ang,"aantal":len(ids),"totaal_m":round(len(ids)*l/1000,2),
          "fase":fase,"leverancier":lev,"part_ids":ids})
    return {"parts":parts,"zaaglijst":rows}

def csv_register(src):
    import csv
    found=sorted(glob.glob(os.path.join(src,"zaaglijst-*.csv")))
    if not found:return []
    with open(found[-1],encoding="utf-8-sig",newline="") as f:
        return list(csv.DictReader(f,delimiter=";"))

def load_register_model(src):
    """Onderdelenregister.json is de bron voor Part_ID, groep, naam, materiaal en maten.
    Fase, leverancier en zaaghoeken staan niet in het register; die komen uit de
    opgeslagen CSV van dezelfde ronde en worden tegen IFC gecontroleerd."""
    from collections import defaultdict
    with open(os.path.join(src,"onderdelenregister.json"),encoding="utf-8") as f:
        reg=json.load(f)
    if isinstance(reg,dict):
        reg=reg.get("onderdelen",reg.get("parts",list(reg.values())))
    csvrows=csv_register(src)
    meta={}
    if csvrows:
        for c in csvrows:
            for pid in [x.strip() for x in c["part_ids"].split(",") if x.strip()]:
                if pid in meta:raise SystemExit("Dubbel in CSV: "+pid)
                meta[pid]={"zaaghoeken":c["zaaghoeken"],"fase":c["fase"],"leverancier":c["leverancier"]}
    else:
        props,_=read_ifc(os.path.join(src,"overkapping-4000x3000.ifc"))
        meta={pid:{"zaaghoeken":v["Zaaghoeken"],"fase":v["Fase"],"leverancier":v["Leverancier"]} for pid,v in props.items()}
    def num(v):
        f=float(str(v).replace(",","."))
        return int(f) if f.is_integer() else f
    parts=[];seen=set()
    for r in reg:
        pid=r["part_id"]
        if pid in seen:raise SystemExit("Dubbel in onderdelenregister: "+pid)
        seen.add(pid)
        if pid not in meta:raise SystemExit("Fase/leverancier ontbreekt voor "+pid)
        m=meta[pid]
        parts.append({"part_id":pid,"group":r["group"],"name":r["name"],"material":r["material"],
            "dikte_mm":num(r["dikte_mm"]),"breedte_mm":num(r["breedte_mm"]),"lengte_mm":num(r["length_mm"]),
            "zaaghoeken":r.get("zaaghoeken",m["zaaghoeken"]),"fase":r.get("fase",m["fase"]),"leverancier":r.get("leverancier",m["leverancier"]),
            "drawing_code":r.get("drawing_code",pid),"artikelnummer":str(r.get("artikelnummer","")),"status":r.get("status","")})
    for pid in meta:
        if pid not in seen:raise SystemExit("Niet in onderdelenregister: "+pid)
    natural=lambda v:[int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)",str(v))]
    grouped=defaultdict(list)
    for q in parts:
        key=tuple(q[k] for k in ("group","name","material","dikte_mm","breedte_mm","lengte_mm","zaaghoeken","fase","leverancier"))
        grouped[key].append(q["part_id"])
    rows=[]
    for idx,(key,ids) in enumerate(sorted(grouped.items(),key=lambda kv:(kv[0][7],kv[0][0],kv[0][1],-kv[0][5])),1):
        g,name,mat,d,b,l,ang,fase,lev=key
        ids=sorted(ids,key=natural)
        rows.append({"regel":idx,"groep":g,"onderdeel":name,"materiaal":mat,"dikte_mm":d,"breedte_mm":b,
          "lengte_mm":l,"zaaghoeken":ang,"aantal":len(ids),"totaal_m":round(len(ids)*l/1000,2),
          "fase":fase,"leverancier":lev,"part_ids":ids})
    return {"parts":parts,"zaaglijst":rows}

def verify_register(src,rows,controles):
    path=os.path.join(src,"onderdelenregister.json")
    if not os.path.exists(path):return controles
    with open(path,encoding="utf-8") as f:reglist=json.load(f)
    if isinstance(reglist,dict):reglist=reglist.get("onderdelen",reglist.get("parts",list(reglist.values())))
    reg={r["part_id"]:r for r in reglist}
    ifc,_=read_ifc(os.path.join(src,"overkapping-4000x3000.ifc"))
    errs=controles["afwijkingen"]
    n=lambda v:float(str(v).replace(",","."))
    app={}
    for r in rows:
        for pid in [x.strip() for x in str(r[7]).split(",") if x.strip()]:app[pid]=r
    for pid in sorted(set(reg)^set(app)):errs.append("Register/app Part_ID ontbreekt aan een kant: "+pid)
    for pid in sorted(set(reg)&set(app)):
        q=reg[pid];r=app[pid]
        for label,a,b in [("groep",q["group"],r[0]),("naam",q["name"],r[1]),("materiaal",q["material"],r[8])]:
            if str(a)!=str(b):errs.append("Register %s %s: %s != app %s"%(pid,label,a,b))
        for label,a,b in [("dikte",q["dikte_mm"],r[2]),("breedte",q["breedte_mm"],r[3]),("lengte",q["length_mm"],r[4])]:
            if abs(n(a)-n(b))>.001:errs.append("Register %s %s: %s != app %s"%(pid,label,a,b))
        p=ifc.get(pid,{})
        if "Artikelnummer" in p and str(p["Artikelnummer"])!=str(q.get("artikelnummer","")):
            errs.append("Register %s artikelnummer: %s != IFC %s"%(pid,q.get("artikelnummer"),p["Artikelnummer"]))
        if "Zaaghoeken" in p:
            ang=p["Zaaghoeken"]
            if r[0] not in ("Schuifpuien","Elektra"):
                want="Haaks / haaks" if ang.startswith("90") else ang
                if want!=str(r[10]):errs.append("IFC %s zaaghoek: %s != app %s"%(pid,ang,r[10]))
    cs=csv_register(src)
    if cs:
        if len(cs)!=len(rows):errs.append("CSV heeft %d regels, app %d"%(len(cs),len(rows)))
        for i,(c,r) in enumerate(zip(cs,rows),1):
            for ck,ai in [("groep",0),("onderdeel",1),("materiaal",8),("part_ids",7),("leverancier",11),("fase",12)]:
                if str(c[ck]).strip()!=str(r[ai]).strip():errs.append("CSV regel %d %s: %s != app %s"%(i,ck,c[ck],r[ai]))
            for ck,ai in [("dikte_mm",2),("breedte_mm",3),("lengte_mm",4),("aantal",5)]:
                if abs(n(c[ck])-n(r[ai]))>.001:errs.append("CSV regel %d %s: %s != app %s"%(i,ck,c[ck],r[ai]))
    # Status en totalen op de nieuwe Z-bladen
    for zp in sorted(glob.glob(os.path.join(src,"sheets","Z-*.pdf"))):
        zs=read_z_tables(zp)
        for z in zs:
            k=int(z["#"])
            if not z.get("nieuw") or k<1 or k>len(rows):continue
            ids=[x.strip() for x in str(rows[k-1][7]).split(",") if x.strip()]
            want=set("VOORLOPIG - NIET ZAGEN" if reg.get(pid,{}).get("status","").startswith("VOORLOPIG") else reg.get(pid,{}).get("status","") for pid in ids)
            got=z["Status"].replace("—","-")
            if want!={got}:errs.append("%s regel %d status: %s != register %s"%(z["sheet"],k,got,sorted(want)))
        if zs and zs[0].get("nieuw"):
            txt=subprocess.run(["pdftotext","-layout",zp,"-"],capture_output=True,text=True).stdout
            m=re.search(r"Bladtotaal Z-\d+:\s*(\d+) stuks.*?Projecttotaal.*?:\s*(\d+) stuks",txt)
            if not m or int(m.group(1))!=sum(int(z["St"]) for z in zs) or int(m.group(2))!=len(reg):
                errs.append(os.path.basename(zp)+": bladtotaal of projecttotaal klopt niet")
    controles.update({"register":len(reg),"csv_regels":len(cs),"bron":"onderdelenregister.json"})
    return controles

def overlay_polygonen(value):
    """Eén polygoon [[x,y],...] of meerdere [[[x,y],...],...]; ook objecten met polygons."""
    if isinstance(value,dict):
        value=value.get("polygons",value.get("polygonen",value.get("polygon",value.get("points",[]))))
    if not isinstance(value,list) or not value:return []
    first=value[0]
    if isinstance(first,dict) and "x" in first:
        value=[[q.get("x"),q.get("y")] for q in value];first=value[0]
    if isinstance(first,list) and len(first)>=2 and isinstance(first[0],(int,float)):
        return [value]
    out=[]
    for v in value:
        out.extend(overlay_polygonen(v) if isinstance(v,(list,dict)) else [])
    return out

def sync_overlays(src,out,codes,parts,swpath):
    dest=os.path.join(out,"overlays")
    os.makedirs(dest,exist_ok=True)
    known={p["part_id"] for p in parts}
    overlays={};embedded={}
    for old in glob.glob(os.path.join(dest,"*.json")):
        c=os.path.splitext(os.path.basename(old))[0]
        if c not in codes or not os.path.exists(os.path.join(src,"overlays",c+".json")):
            os.remove(old)
    import math
    for c in codes:
        f=os.path.join(src,"overlays",c+".json")
        if not os.path.isfile(f):continue
        with open(f,encoding="utf-8") as fh:d=json.load(fh)
        if not isinstance(d,dict):raise SystemExit("Overlay is geen object: "+f)
        data=d
        for k in ("overlays_px","parts","onderdelen","overlays"):
            if isinstance(d.get(k),dict):data=d[k];break
        bw,bh=(d.get("image_px") or [2339,1654])
        for pid,v in data.items():
            if pid.startswith("_") or pid in ("dpi","width","height","breedte","hoogte","sheet","blad","page_mm","image_px","part_count","overlays_mm","overlays_px"):continue
            if pid not in known:raise SystemExit("Overlay %s bevat onbekende Part_ID: %s"%(c,pid))
            polys=overlay_polygonen(v)
            goed=[]
            for poly in polys:
                xs=[q[0] for q in poly]; ys=[q[1] for q in poly]
                if min(xs)<-20 or min(ys)<-20 or max(xs)>bw+20 or max(ys)>bh+20:
                    print("Overlay %s %s: polygoon valt buiten het blad, niet gebruikt"%(c,pid))
                    continue
                goed.append(poly)
            if polys and not goed: continue
            polys=goed
            for poly in polys:
                if len(poly)<3:raise SystemExit("Overlay %s %s: polygoon heeft minder dan 3 punten"%(c,pid))
                for q in poly:
                    if not isinstance(q,list) or len(q)<2 or not all(isinstance(x,(int,float)) and math.isfinite(x) for x in q[:2]):
                        raise SystemExit("Overlay %s %s: ongeldig punt %r"%(c,pid,q))
        schoon={}
        for pid,v in data.items():
            if pid.startswith("_") or pid in ("dpi","width","height","breedte","hoogte","sheet","blad","page_mm","image_px","part_count","overlays_mm","overlays_px"):continue
            goed=[]
            for poly in overlay_polygonen(v):
                xs=[q[0] for q in poly]; ys=[q[1] for q in poly]
                if min(xs)<-20 or min(ys)<-20 or max(xs)>bw+20 or max(ys)>bh+20:continue
                goed.append([[round(q[0],1),round(q[1],1)] for q in poly])
            if goed:schoon[pid]=goed
        if not schoon:
            if os.path.exists(os.path.join(dest,c+".json")):os.remove(os.path.join(dest,c+".json"))
            continue
        with open(os.path.join(dest,c+".json"),"w",encoding="utf-8") as fh:
            json.dump(schoon,fh,ensure_ascii=False,separators=(",",":"))
        overlays[c]="werktekeningen/overlays/%s.json"%c
        embedded[c]=schoon
    return overlays,embedded

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bron", required=True)
    ap.add_argument("--app", required=True)
    ap.add_argument("--ronde", default="r1")
    ap.add_argument("--generator-src", default="/workspace/tuinoverkapping/werktekeningen/src")
    ap.add_argument("--versie", help="nieuwe appversie, bijv. aitest20270102w3; werkt ?v= en de offline-cache bij")
    a = ap.parse_args()
    sys.dont_write_bytecode = True
    from_register = os.path.exists(os.path.join(a.bron, "onderdelenregister.json"))
    model = load_register_model(a.bron) if from_register else load_saved_model(a.bron)
    if not from_register:
        BLADNAMEN.update({"W-05": "Voorwand schuifpui 3-spoor", "W-06": "Linker zijwand schuifpui 2-spoor", "W-07": "Rechter zijwand schuifpui en HWA"})
    parts = model["parts"]
    # Elektrische botsingen staan niet altijd in het rapport. Neem ze alleen over
    # van de huidige generator wanneer die exact bij deze opgeslagen uitvoer hoort.
    clashes = None
    clash_report = os.path.join(a.bron, "rapport-%s.json" % a.ronde)
    if os.path.exists(clash_report):
        with open(clash_report, encoding="utf-8") as f:
            cr = json.load(f)
        for ck in ("electrical_clashes", "elektra_botsingen"):
            if ck in cr:
                clashes = len(cr[ck]) if isinstance(cr[ck], list) else cr[ck]
    if clashes is None:
        sys.path.insert(0, a.generator_src)
        try:
            import model_loader as M
            current = M.load_model()
            same = len(current["zaaglijst"]) == len(model["zaaglijst"]) and all(
                all(x.get(k) == y.get(k) for k in y)
                for x, y in zip(current["zaaglijst"], model["zaaglijst"]))
            if same and "electrical_clashes" in current:
                clashes = len(current["electrical_clashes"] or [])
        except Exception as ex:
            print("Huidige model_loader niet gebruikt:", ex)
    previous_manifest = os.path.join(a.app, "werktekeningen", "manifest.json")
    previous_ifc = os.path.join(a.app, "werktekeningen", "overkapping-4000x3000.ifc")
    if clashes is None and os.path.exists(previous_manifest) and os.path.exists(previous_ifc):
        with open(previous_ifc, "rb") as f1, open(os.path.join(a.bron, "overkapping-4000x3000.ifc"), "rb") as f2:
            if f1.read() == f2.read():
                with open(previous_manifest, encoding="utf-8") as f:
                    prev = json.load(f)
                if prev.get("ronde") == a.ronde:
                    clashes = (prev.get("rapport") or {}).get("elektra_botsingen")
    model["elektra_botsingen"] = clashes
    out = os.path.join(a.app, "werktekeningen")
    os.makedirs(os.path.join(out, "png"), exist_ok=True)
    os.makedirs(os.path.join(out, "pdf"), exist_ok=True)
    codes = sorted(os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(a.bron, "sheets", "*.pdf")))
    zcodes = [c for c in codes if c.startswith("Z-")]
    for i, c in enumerate(zcodes):
        BLADNAMEN[c] = "Zaaglijst %d/%d" % (i + 1, len(zcodes))
    # verwijder gegenereerde bladen en bundels van een vorige ronde die deze ronde niet meer bestaan
    bundle_now = sorted(glob.glob(os.path.join(a.bron, "Tuinoverkapping-Twente-Werktekeningen-*.pdf")))
    for old in glob.glob(os.path.join(out, "png", "*.png")) + glob.glob(os.path.join(out, "pdf", "*.pdf")):
        base = os.path.basename(old)
        stem = os.path.splitext(base)[0]
        if stem in codes:
            continue
        if bundle_now and base == os.path.basename(bundle_now[0]):
            continue
        os.remove(old)
    bladen = []
    markers = {}
    for c in codes:
        src_pdf = os.path.join(a.bron, "sheets", c + ".pdf")
        shutil.copy2(src_pdf, os.path.join(out, "pdf", c + ".pdf"))
        png = os.path.join(out, "png", c + ".png")
        src_png = os.path.join(a.bron, "png", c + ".png")
        if os.path.exists(src_png):
            shutil.copy2(src_png, png)
        else:
            subprocess.run(["pdftoppm", "-png", "-r", str(DPI), "-singlefile", src_pdf, png[:-4]], check=True)
        from PIL import Image
        w, h = Image.open(png).size
        bladen.append({"code": c, "naam": BLADNAMEN.get(c, c), "png": "werktekeningen/png/%s.png" % c,
                       "pdf": "werktekeningen/pdf/%s.pdf" % c, "w": w, "h": h})
        bladen[-1].update(tabel_uitsnedes(c, png, src_pdf, crop_regions(png, src_pdf)))
        # Alleen echte onderdeelgeometrie wordt gemarkeerd; nooit tekstlabels.
        markers[c] = {}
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
    data = {"bron": "onderdelenregister.json" if from_register else "overkapping-4000x3000.ifc", "ronde": a.ronde, "order": "4000x3000",
            "zaaglijst": rows,
            "parts": {p["part_id"]: dict({"groep": p["group"], "naam": p["name"], "d": p["dikte_mm"], "b": p["breedte_mm"], "l": p["lengte_mm"]},
              **({k2: p[k1] for k1, k2 in [("material","materiaal"),("artikelnummer","artikelnummer"),("status","status"),("leverancier","leverancier"),("fase","fase"),("drawing_code","tekeningcode")]} if from_register else {})) for p in parts}}
    with open(os.path.join(out, "data-4000x3000.js"), "w", encoding="utf-8") as f:
        f.write("/* Gegenereerd door sync-werktekeningen.py uit het IFC-bestand van de gekozen ronde (%s). Niet met de hand aanpassen. */\n" % a.ronde)
        f.write("window.WT_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n")

    controles = verify_register(a.bron, rows, verify_data(a.bron, rows))
    register_out = os.path.join(out, "onderdelenregister.json")
    if from_register:
        shutil.copy2(os.path.join(a.bron, "onderdelenregister.json"), register_out)
    overlays, embedded = sync_overlays(a.bron, out, codes, parts, os.path.join(a.app, "sw.js"))
    if controles["afwijkingen"]:
        print(json.dumps(controles["afwijkingen"], ensure_ascii=False, indent=1))
        raise SystemExit("Controle mislukt: zaaglijst wijkt af van IFC of Z-bladen.")
    print("controle IFC/Z:", controles["ifc"], "IFC-onderdelen,", controles["app"], "app-onderdelen,",
          controles["z_regels"], "Z-regels, 0 afwijkingen;", len(controles["afrondingen"]), "afrondingen op Z-bladen")

    rapport_path = os.path.join(a.bron, "rapport-%s.json" % a.ronde)
    if not os.path.exists(rapport_path):
        found = sorted(glob.glob(os.path.join(a.bron, "rapport-*.json")))
        rapport_path = found[-1] if found else ""
    rapport = None
    if rapport_path:
        with open(rapport_path, encoding="utf-8") as f:
            rr = json.load(f)
        qi = rr.get("ifc", {})
        qd = rr.get("dxf", {})
        rapport = {
            "bestand": os.path.basename(rapport_path), "ronde": rr.get("round", a.ronde),
            "bladen": rr.get("sheet_count", len(bladen)), "dpi": rr.get("dpi"),
            "ifc": {k: qi.get(k) for k in ["schema", "created_elements", "ifc_elements_readback", "zaaglijst_total_qty", "exact_match", "validation_errors"]},
            "dxf": {k: qd.get(k) for k in ["dxf_version", "entities", "audit_errors"]},
            "samenvatting": rr.get("summary", {}),
            "kleinste_tekst_mm": min([q.get("min_visible_cap_mm") for q in rr.get("quality_checks", []) if q.get("min_visible_cap_mm") is not None] or [0]),
            "cross_sheet_errors": len(rr.get("cross_sheet_errors", []) or []),
        }
        shutil.copy2(rapport_path, os.path.join(out, "rapport.json"))
    rapport = rapport or {}
    rapport["elektra_botsingen"] = model.get("elektra_botsingen")

    manifest = {
        "bron": "Revit-vrije tekeninggenerator", "ronde": a.ronde, "datum": __import__("datetime").date.today().strftime("%d-%m-%Y"), "dpi": DPI,
        "bundel": ("werktekeningen/pdf/" + bundle_name) if bundle_name else None,
        "bladen": bladen,
        "markeringen": markers,
        "overlays": overlays,
        "overlay_dpi": 200,
        "overlay_data": embedded,
        "ifc": "werktekeningen/overkapping-4000x3000.ifc",
        "controle": controles,
        "rapport": rapport,
    }
    if rapport.get("dpi"):
        manifest["dpi"] = rapport["dpi"]
    manifest["tekeningverschillen"] = annotation_differences(a.bron, rows, parts)
    if from_register:
        manifest["onderdelenregister"] = "werktekeningen/onderdelenregister.json"
        cp = os.path.join(a.bron, "controle-1op1-%s.json" % a.ronde)
        if os.path.exists(cp):
            with open(cp, encoding="utf-8") as f:
                manifest["generatorcontrole"] = json.load(f)
    for verschil in manifest["tekeningverschillen"]:
        print("Aandacht:", verschil)
    if "rr" in locals() and rapport_path:
        rv = rr.get("revit_version") or rr.get("revit_versie")
        if rv:
            manifest["revit_versie"] = str(rv)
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

    # data.js en offline-cache meenemen, zodat een volgende ronde alleen dit script nodig heeft
    datajs = os.path.join(a.app, "data.js")
    if os.path.exists(datajs):
        with open(datajs, encoding="utf-8") as f:
            dl = f.readlines()
        for i, line in enumerate(dl):
            for name in ("ZAAGLIJSTEN", "ORDER_META"):
                prefix = "window." + name + " = "
                if line.startswith(prefix):
                    obj = json.loads(line[len(prefix):].strip().rstrip(";"))
                    if name == "ZAAGLIJSTEN":
                        obj["4000x3000"] = rows
                    else:
                        obj["revisie"] = "generator " + a.ronde
                        obj["datum"] = manifest["datum"]
                        obj["bladen"] = [{"code": b["code"], "naam": b["naam"], "src": b["png"], "w": b["w"], "h": b["h"]} for b in bladen]
                        epdf = next((b["pdf"] for b in bladen if b["code"] == "E-01"), None)
                        zpdf = next((b["pdf"] for b in bladen if b["code"] == "Z-01"), None)
                        obj["pdf"] = {"werkboekje": manifest["bundel"], "elektra": epdf, "zaaglijst": zpdf}
                        obj["aantalRegels"] = len(rows)
                        obj["aantalElektra"] = sum(int(r[5]) for r in rows if str(r[0]).startswith("Elektra"))
                        for od in obj.get("orders", {}).values():
                            if od.get("maat") == "4000x3000":
                                od["revisie"] = "generator " + a.ronde
                    dl[i] = prefix + json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + ";\n"
        with open(datajs, "w", encoding="utf-8") as f:
            f.writelines(dl)

    swpath = os.path.join(a.app, "sw.js")
    if os.path.exists(swpath):
        with open(swpath, encoding="utf-8") as f:
            sw = f.read()
        sw = sw.replace('"./zaaglijsten.json",\n', '')
        sw = re.sub(r'^\s*"\./werktekeningen/(?:png|pdf|overlays)/[^"]+",?\n', '', sw, flags=re.M)
        add = ["  " + json.dumps("./" + b["png"]) + ",\n" for b in bladen]
        add += ["  " + json.dumps("./" + path) + ",\n" for path in overlays.values()]
        if manifest["bundel"]:
            add.append("  " + json.dumps("./" + manifest["bundel"]) + ",\n")
        sw = sw.replace("var CORE = [\n", "var CORE = [\n" + "".join(add), 1)
        if a.versie:
            sw = re.sub(r'\?v=[A-Za-z0-9._-]+', "?v=" + a.versie, sw)
            sw = re.sub(r'var CACHE = "[^"]+";', 'var CACHE = "werkplaats-' + a.versie.replace("aitest", "aitest-") + '";', sw)
        with open(swpath, "w", encoding="utf-8") as f:
            f.write(sw)
    if a.versie:
        for fn in ("index.html",):
            fp = os.path.join(a.app, fn)
            with open(fp, encoding="utf-8") as f:
                tx = f.read()
            tx = re.sub(r'\?v=[A-Za-z0-9._-]+', "?v=" + a.versie, tx)
            tx = re.sub(r'(<b id="revStamp">)[^<]*(</b>)', lambda m: m.group(1) + "tekeningen generator " + a.ronde + m.group(2), tx)
            with open(fp, "w", encoding="utf-8") as f:
                f.write(tx)
        fp = os.path.join(a.app, "app.js")
        with open(fp, encoding="utf-8") as f:
            tx = f.read()
        tx = re.sub(r'var VERSIE = "[^"]+";', 'var VERSIE = "' + a.versie + '";', tx)
        with open(fp, "w", encoding="utf-8") as f:
            f.write(tx)

if __name__ == "__main__":
    main()
