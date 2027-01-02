/* Werkplaats- & Montagegids - Tuinoverkapping Twente - 3-fasen stappenproces (12 stappen) - tekeningen uit de Revit-vrije generator (werktekeningen/) */
(function () {
  "use strict";

  var STORE = "tt-werkplaats-ai-test-proces-v3";
  var VERSIE = "aitest20270102w5";
  var LIVE = "https://monoshort.github.io/overkapping-werkplaats-ai-test/";

  var META = window.ORDER_META || { revisie: "generator r1", datum: "02-01-2027", orders: {}, bladen: [] };
  /* Tekeningen en zaaglijst komen uit de Revit-vrije generator, via werktekeningen/manifest.js en data-4000x3000.js.
     Een nieuwe generatorronde = sync-werktekeningen.py opnieuw draaien; deze code hoeft niet te wijzigen (zie README.md). */
  var WT = window.WT_MANIFEST || { bladen: [], markeringen: {}, ronde: "?" };
  if (window.WT_DATA && window.WT_DATA.zaaglijst && window.ZAAGLIJSTEN) window.ZAAGLIJSTEN["4000x3000"] = window.WT_DATA.zaaglijst;
  var BLADNAAM = {};
  (WT.bladen || []).forEach(function (b) { BLADNAAM[b.code] = b.naam; });
  function B(code) { return [code, BLADNAAM[code] || code]; }
  var ORDERS = {
    "4000x3000": { label: "4000 × 3000 mm", code: "TT-2026-4X3-REV8C" },
    "5000x3500": { label: "5000 × 3500 mm", code: "TT-5000x3500" }
  };
  var FASES = [
    { n: 1, kort: "1. Inkoop", lang: "Inkoop & ontvangst", mid: "Inkoop" },
    { n: 2, kort: "2. In de hal", lang: "Productie & montage in de hal", mid: "In de hal" },
    { n: 3, kort: "3. Bij de klant", lang: "Bij de klant", mid: "Bij de klant" }
  ];

  /* Leveranciersgroepen voor Besteld / Geleverd */
  var LEV = [
    { id: "hout", naam: "Hout & plaatmateriaal", wie: "Houthandel RTT · eigen werkplaats" },
    { id: "staal", naam: "Staal & schroefpalen", wie: "WSF Schroeffundering · aluminium kokers" },
    { id: "deponti", naam: "Deponti schuifpuien", wie: "Deponti Fiano · rails, glas, wielen" },
    { id: "epdm", naam: "EPDM & zetwerk", wie: "EPDM, daktrim, boei- en kolomzetwerk" },
    { id: "elektra", naam: "Elektramat", wie: "Spots, kabels, AK1, WCD, schakelaar" }
  ];
  var PER_LEVERANCIER = !!(window.WT_DATA && window.WT_DATA.bron === "onderdelenregister.json");
  function leverancierVan(r) {
    var l = String((r && r[11]) || "").trim();
    if (/^Deponti\b/i.test(l)) return { id: "deponti", naam: "Deponti", wie: "Deponti Fiano schuifpuien" };
    if (l === "Eigen werkplaats Tuinoverkapping Twente") return { id: "eigen", naam: "Eigen werkplaats", wie: "Tuinoverkapping Twente" };
    if (l === "Tuinoverkapping Twente") return { id: "eigen", naam: "Eigen werkplaats", wie: "Tuinoverkapping Twente" };
    if (l === "Houthandel RTT") return { id: "rtt", naam: l, wie: "Hout & plaatmateriaal" };
    if (l === "WSF Schroeffundering") return { id: "wsf", naam: "WSF schroefpalen", wie: "Schroefpalen" };
    if (l === "Elektramat") return { id: "elektra", naam: l, wie: "Elektrische onderdelen" };
    return { id: "lev-" + (l.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "onbekend"), naam: l || "Leverancier onbekend", wie: "" };
  }
  var OUDE_LEV = LEV;
  function perLeverancier() { return PER_LEVERANCIER && (!state || state.order === "4000x3000"); }
  if (PER_LEVERANCIER) {
    var bekendeLev = {};
    (window.WT_DATA.zaaglijst || []).forEach(function (r) {
      var l = leverancierVan(r);
      bekendeLev[l.id] = l;
    });
    var levVolgorde = ["rtt", "eigen", "tt", "wsf", "deponti", "elektra"];
    LEV = Object.keys(bekendeLev).map(function (k) { return bekendeLev[k]; });
    LEV.sort(function (a, b) {
      var x = levVolgorde.indexOf(a.id), y = levVolgorde.indexOf(b.id);
      return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
    });
  }
  var REGISTER_LEV = LEV;
  function levVan(r) {
    var g = r[0], o = String(r[1]), lev = String(r[11] || "");
    if (typeof state !== "undefined" && perLeverancier()) return leverancierVan(r).id;
    if (/^Elektra/.test(g) || /Elektramat/.test(lev)) return "elektra";
    if (g === "Schuifpuien") return "deponti";
    if (g === "Fundering" || /alumin/i.test(o) && g !== "Zetwerk") return "staal";
    if (g === "Zetwerk" || g === "HWA" || /EPDM/i.test(o)) return "epdm";
    return "hout";
  }

  /* Zaagvolgorde in bouwvolgorde */
  var ZAAGCATS = [
    { id: "fund", kort: "Fundering", naam: "Fundering" },
    { id: "hsb", kort: "HSB & kolommen", naam: "HSB & kolommen" },
    { id: "dak", kort: "Dak", naam: "Dak" },
    { id: "plafond", kort: "Plafond & sandwich", naam: "Plafond & sandwich" },
    { id: "bekleding", kort: "Bekleding", naam: "Bekleding" },
    { id: "boei", kort: "Boei & zetwerk", naam: "Boei & zetwerk" },
    { id: "pui", kort: "Schuifpuien", naam: "Schuifpuien" },
    { id: "elektra", kort: "Elektra", naam: "Elektra" }
  ];
  function zaagCatVan(r) {
    var g = r[0], o = String(r[1]);
    if (g === "Fundering") return "fund";
    if (g === "HSB-Wanden" || g === "Kolommen") return "hsb";
    if (g === "Dakconstructie") return "dak";
    if (g === "Dakpakket") return /plafond/i.test(o) ? "plafond" : "dak";
    if (g === "Plaatwerk") return "plafond";
    if (g === "Bekleding") return "bekleding";
    if (g === "Boei" || g === "Zetwerk" || g === "HWA") return "boei";
    if (g === "Schuifpuien") return "pui";
    if (/^Elektra/.test(g)) return "elektra";
    return "boei";
  }

  var STEPS = [
    { n: 1, fase: 1, kort: "Besteld", titel: "Besteld", element: "Alle elementen · inkoop per leverancier", bladen: [] },
    { n: 2, fase: 1, kort: "Geleverd", titel: "Geleverd", element: "Alle elementen · leveringen in de hal", bladen: [] },
    { n: 3, fase: 2, kort: "Zagen", titel: "Zagen & labelen", element: "", bladen: [] },
    { n: 4, fase: 2, kort: "HSB-wanden", titel: "Kolommen & HSB-wanden (spouw open)", element: "Element A – achterwand · Element C – linkerwand (HSB-frames) · kolommen", bladen: WT.onderdelenregister ? [B("W-03"), B("W-06"), B("D-03"), B("D-05")] : [B("W-03"), B("D-03"), B("D-05")], let: WT.onderdelenregister ? "Linkerwand dicht: sandwich 60 + regelwerk 44×70 = 130 mm (W-06)." : "" },
    { n: 5, fase: 2, kort: "Dak", titel: "Dakconstructie, OSB, PIR & EPDM (plafond open)", element: "Element D – dak (balklaag, dakpakket, dakrand)", bladen: [B("W-08"), B("D-01"), B("D-02"), B("D-03")] },
    { n: 6, fase: 2, kort: "Verborgen elektra", titel: "Verborgen elektra (in wand- en dakspouw)", element: WT.onderdelenregister ? "HSB-achterwand, HSB-linkerwand en dak · spouwen open" : "Element A – achterwand en Element D – dak (spouwen open)", bladen: [B("E-02"), B("E-01"), B("E-03")],
      let: "Alle kabels en lasdozen in wand- en dakspouw gelegd en gecontroleerd vóór dichtzetten" },
    { n: 7, fase: 2, kort: "Bekleding", titel: "Plafond, sandwichpanelen, bekleding, boei & zetwerk", element: WT.onderdelenregister ? "Achterwand (Douglas, sandwich) · linkerwand (sandwich) · plafond · boei" : "Element A – achterwand (Douglas, sandwich) · plafond · boei en zetwerk", bladen: WT.onderdelenregister ? [B("W-04"), B("W-06"), B("D-05"), B("D-03"), B("D-01"), B("D-02")] : [B("W-04"), B("D-05"), B("D-03"), B("D-01"), B("D-02")], let: WT.onderdelenregister ? "Douglas op de linkerwand: open punt Niels. Douglas achterwand: voorlopig, niet zagen." : "" },
    { n: 8, fase: 2, kort: "Schuifpuien", titel: "Deponti-schuifpuien (in de hal)", element: "Element B – voorwand (4-spoor) · rechterwand (3-spoor)", bladen: [B("W-05"), B("W-07"), B("D-01"), B("D-04")] },
    { n: 9, fase: 2, kort: "Afwerking", titel: "Afwerking: elektra afmonteren & transportklaar maken", element: "Hele overkapping · elektra afmonteren en transportklaar", bladen: [B("E-04"), B("E-03"), B("E-01")] },
    { n: 10, fase: 3, kort: "Schroefpalen", titel: "Schroefpalen & fundering bij de klant", element: "Fundering – schroefpalen en funderingsbalken", bladen: [B("W-02"), B("D-04")],
      let: "Kruismaten max. 5 mm verschil en alles waterpas, vóór het plaatsen" },
    { n: 11, fase: 3, kort: "Plaatsen", titel: "Overkapping plaatsen op de fundering", element: "Hele overkapping op de fundering", bladen: [B("W-01"), B("W-09"), B("W-02")] },
    { n: 12, fase: 3, kort: "Oplevering", titel: "Oplevering aan de klant", element: "Hele overkapping · oplevering", bladen: [B("W-01"), B("W-09")] }
  ];

  var EIND = [
    { id: "geplaatst", titel: "Overkapping geplaatst op de fundering" },
    { id: "waterpas", titel: "Waterpas & haaksheid" },
    { id: "pui", titel: "Schuifpuien lopen soepel" },
    { id: "elektra", titel: "Elektra getest" },
    { id: "epdm", titel: "EPDM / HWA dicht" },
    { id: "terrein", titel: "Terrein schoon" }
  ];

  if (WT.onderdelenregister) {
    var fundPalen = (window.WT_DATA && window.WT_DATA.zaaglijst || []).filter(function (r) { return r[0] === "Fundering" && /schroef/i.test(r[1]); });
    var aantalPalen = fundPalen.reduce(function (a, r) { return a + Number(r[5]); }, 0);
    STEPS[7].element = "Element B – voorwand (4-spoor, 4× 900 mm) · rechterwand (3-spoor, 3× 820 mm)";
    STEPS[7].bladen = [B("W-05"), B("W-07"), B("D-01"), B("D-04")];
    STEPS[9].titel = aantalPalen + " schroefpalen & fundering bij de klant";
    STEPS[9].element = aantalPalen + " schroefpalen (" + fundPalen.map(function (r) { return r[5] + "× L=" + r[4] + " mm"; }).join(" + ") + ") · 4 funderingsbalken";
  }

  /* Zones in procenten van het blad: [x, y, b, h] (uit de rev8c-werkplaatsversie) */
  var ZONES = {
    "W-02": { achter: [31.5, 22.5, 39.5, 7], links: [31.5, 29, 3.5, 31], rechts: [67.5, 29, 3.5, 31], voor: [35, 58.5, 32.5, 4.5],
      kolLA: [31, 22, 5.5, 8], kolRA: [66.5, 22, 5.5, 8], kolLV: [31, 57.5, 5.5, 8], kolRV: [66.5, 57.5, 5.5, 8] },
    "W-03": { achter: [14, 21.5, 38.5, 4], voor: [14, 58.5, 38.5, 4.5], links: [13.5, 22, 3.5, 40], rechts: [49.5, 22, 3.5, 40],
      palenL: [12.5, 21, 5, 42], palenR: [48.5, 21, 5, 42], palenA: [14, 20.5, 39, 5], palenV: [14, 57.5, 39, 5.5] },
    "W-04": { dak: [15.5, 23, 37.5, 41], achter: [15.5, 22.5, 37.5, 4], voor: [15.5, 59, 37.5, 5], links: [15, 23, 4, 41], rechts: [49.5, 23, 4, 41], hwa: [49, 23.5, 4.5, 6] },
    "W-05": { dak: [32.5, 21, 38.5, 40.5], hwa: [67, 21.5, 4, 5] },
    "W-06": { plafond: [33, 22, 37.5, 39.5] },
    "W-07": { links: [8, 20, 40, 48], rechts: [50, 20, 42, 42], dakL: [8, 20, 40, 10], dakR: [50, 20, 42, 9] },
    "W-08": { wand: [6, 12.5, 55, 53], boven: [6, 12.5, 55, 8], onder: [6, 60, 55, 5.5], kolommen: [54, 12.5, 7.5, 53] },
    "W-09": { voor: [18, 12, 22.5, 27], achter: [61, 12, 22.5, 27], links: [20.5, 50, 16.5, 27], rechts: [62, 50, 16.5, 27],
      boeiVoor: [18, 12, 22.5, 6], boeiAchter: [61, 12, 22.5, 6], fund: [18, 33, 22.5, 7] },
    "W-10": { kolom1: [24, 9, 30, 21], wand: [17, 37, 34, 15], kolom2: [17, 63, 35, 23], bekleding: [17, 64, 34, 10] },
    "W-11": { dakrandL: [0, 12, 25, 28], dakrandR: [30, 12, 31, 28], sandwich: [0, 50, 26, 32], rail: [51, 54, 9, 22] },
    "E-01": { plan: [31, 26, 34, 37], spots: [34, 34, 28, 26], wand: [31, 26, 34, 6] },
    "W-12": { plan: [31, 26, 34, 37] }
  };

  function zonesVoor(r, blad) {
    var g = r[0], o = String(r[1]).toLowerCase(), pid = String(r[7] || "").toUpperCase();
    var Z = ZONES[blad] || {};
    var out = [];
    function add(k) { if (Z[k]) out.push(Z[k]); }
    if (blad === "W-02") {
      if (g === "Bekleding" || g === "HSB-Wanden" || g === "Plaatwerk") add("achter");
      else if (g === "Kolommen" || (g === "Zetwerk" && o.indexOf("kolom") >= 0)) { add("kolLA"); add("kolRA"); add("kolLV"); add("kolRV"); }
      else if (g === "Schuifpuien" || g === "Fundering") { add("links"); add("rechts"); add("voor"); }
      else if (g === "Boei" || g === "Zetwerk") { add("links"); add("rechts"); add("voor"); add("achter"); }
      else { add("achter"); add("voor"); }
    } else if (blad === "W-03") {
      if (/schroef/i.test(r[1])) { if (/800/.test(r[1])) add("palenV"); else { add("palenA"); add("palenL"); add("palenR"); } }
      else if (/ACHTER/.test(pid)) add("achter");
      else if (/VOOR/.test(pid)) add("voor");
      else { add("links"); add("rechts"); }
    } else if (blad === "W-04") {
      if (g === "HWA") add("hwa");
      else if (/RA01/.test(pid)) add("achter");
      else if (/RV01|AF-V01|AH-VOOR/.test(pid)) add("voor");
      else if (/RL0|RR0|OP-LINKS|OP-RECHTS/.test(pid)) { add("links"); add("rechts"); }
      else if (/OP-VOOR/.test(pid)) add("voor");
      else add("dak");
    } else if (blad === "W-05") { add("dak"); if (g === "HWA") add("hwa"); }
    else if (blad === "W-06") add("plafond");
    else if (blad === "W-07") { add("dakL"); add("dakR"); }
    else if (blad === "W-08") {
      if (/BOV/.test(pid)) add("boven");
      else if (/OND/.test(pid)) add("onder");
      else add("wand");
    } else if (blad === "W-09") {
      if (g === "Bekleding") add("achter");
      else if (g === "Boei") add("boeiVoor");
      else if (g === "Fundering") add("fund");
      else if (/-L-/.test(pid)) add("links");
      else if (/-R-/.test(pid)) add("rechts");
      else if (/-V-/.test(pid)) add("voor");
      else { add("voor"); add("links"); add("rechts"); }
    } else if (blad === "W-10") {
      if (g === "Bekleding") add("bekleding");
      else if (g === "Plaatwerk" || /SW/.test(pid)) add("wand");
      else if (g === "HWA") add("kolom2");
      else { add("kolom1"); add("kolom2"); }
    } else if (blad === "W-11") {
      if (/looprail|onderprofiel|glasdrager|wiel|loopsysteem/i.test(o)) add("rail");
      else if (g === "Dakpakket") add("dakrandL");
      else { add("dakrandL"); add("dakrandR"); }
    } else if (blad === "E-01" || blad === "W-12") {
      if (/spot/i.test(o)) add("spots");
      else if (/wcd|schakelaar|wandlamp/i.test(o)) add("wand");
      else add("plan");
    }
    return out;
  }

  /* ---------------- state ---------------- */
  var state = load();

  function load() {
    var s = { step: 1, order: "4000x3000", theme: "licht", tv: false, done: {}, chk: {}, dat: {}, blad: {},
      zcat: "alle", zpos: 0, sel: null, pages: {}, oplTab: "controles", oplev: {} };
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === "object") {
          s.step = Math.min(12, Math.max(1, parseInt(p.step, 10) || 1));
          if (ORDERS[p.order]) s.order = p.order;
          if (p.theme === "donker" || p.theme === "contrast") s.theme = p.theme;
          s.tv = !!p.tv;
          s.done = p.done || {}; s.chk = p.chk || {}; s.dat = p.dat || {}; s.blad = p.blad || {};
          s.zcat = p.zcat || "alle"; s.zpos = parseInt(p.zpos, 10) || 0;
          s.pages = p.pages || {};
          s.oplTab = p.oplTab === "handtekening" ? "handtekening" : "controles";
          s.oplev = p.oplev || {};
        }
      }
    } catch (e) {}
    try {
      var q = new URLSearchParams(location.search || "");
      var qo = (q.get("order") || "").trim().toUpperCase();
      if (qo) {
        if (qo === "TT-5000X3500" || qo === "5000X3500") s.order = "5000x3500";
        else s.order = "4000x3000";
      }
      var qs = parseInt(q.get("stap") || "", 10);
      if (qs >= 1 && qs <= 12) s.step = qs;
    } catch (e) {}
    var h = /^#stap-(\d+)$/.exec(location.hash || "");
    if (h && +h[1] >= 1 && +h[1] <= 12) s.step = +h[1];
    return s;
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }

  var $ = function (id) { return document.getElementById(id); };
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function rows() { return (window.ZAAGLIJSTEN && window.ZAAGLIJSTEN[state.order]) || []; }
  function isRev8c() { return state.order === "4000x3000"; }
  function bronTekst() { return "tekeningen generator " + (WT.ronde || ""); }
  function orderCode() { return ORDERS[state.order].code; }
  function revTekst() { return isRev8c() ? bronTekst() + " · " + (WT.datum || "02-01-2027") : "voorbeeld · alleen 4000 × 3000 uit de generator"; }
  function bladMeta(code) {
    var b = WT.bladen || [];
    for (var i = 0; i < b.length; i++) if (b[i].code === code) return { code: code, naam: b[i].naam, src: b[i].png, pdf: b[i].pdf, w: b[i].w, h: b[i].h, uitsnede: b[i].uitsnede, kader: b[i].kader, delen: b[i].delen, notities: b[i].notities, tabel: b[i].tabel, hoofd: b[i].hoofd, masker: b[i].masker, tabelKop: b[i].tabel_kop, tabelDelen: b[i].tabel_delen };
    return { code: code, naam: "", src: "", w: 2339, h: 1654 };
  }
  function bladSrc(src) { return src ? src + "?v=" + VERSIE : ""; }
  function pidLijst(r) {
    return String((r && r[7]) || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function partOf(r) { return (r && r[7]) || ""; }
  /* Opeenvolgende Part_IDs als bereik tonen; geen enkel ID valt weg. */
  function idBereik(text) {
    var ids=String(text||"").split(",").map(function(x){return x.trim();}).filter(Boolean);
    var out=[];
    for(var i=0;i<ids.length;){
      var m=/^(.*?)(\d+)$/.exec(ids[i]),j=i+1;
      if(m){
        while(j<ids.length){
          var n=/^(.*?)(\d+)$/.exec(ids[j]);
          if(!n||n[1]!==m[1]||n[2].length!==m[2].length||Number(n[2])!==Number(m[2])+j-i)break;
          j++;
        }
      }
      if(j-i>=3)out.push(ids[i]+" t/m "+ids[j-1]);
      else for(var k=i;k<j;k++)out.push(ids[k]);
      i=j;
    }
    return out.join(", ");
  }
  /* Blad(en) van een zaagregel: uit het manifest als dat een koppeling heeft, anders op groep/Part_ID. */
  function bladenVanRij(r) {
    var g = r[0], o = String(r[1]), pid = String(r[7] || "").toUpperCase();
    if (WT.onderdelenregister) {
      var links = /(?:^|,\s*)(?:HSB-L-|SW-L-|ZET-SW-OND-L)/.test(pid);
      if (links) return ["W-06", "W-09"];
      if (g === "Schuifpuien") {
        var pui = /PUI-R-/.test(pid) && !/PUI-V-/.test(pid) ? ["W-07"] : (/PUI-R-/.test(pid) ? ["W-05", "W-07"] : ["W-05"]);
        return pui.concat([/-OND/.test(pid) ? "D-04" : "D-01"]);
      }
      if (g === "Fundering" && /FND-LINKS|FND-ACHTER/.test(pid)) return ["W-02", "W-09"];
    }
    if (g === "Fundering") return /schroef/i.test(o) ? ["W-02"] : ["W-02", "D-04"];
    if (g === "HSB-Wanden") return /BOV|OP\d/.test(pid) ? ["D-03", "W-03"] : ["W-03"];
    if (g === "Kolommen") return ["W-01"];
    if (g === "Dakconstructie") return /AH-|OP-/.test(pid) ? ["W-08", "D-01"] : (/RA01/.test(pid) ? ["W-08", "D-03"] : ["W-08", "D-01"]);
    if (g === "Dakpakket") return /plafond/i.test(o) ? ["W-08", "D-03"] : ["D-02", "W-08"];
    if (g === "Plaatwerk") return ["D-03"];
    if (g === "Bekleding") return ["W-04", "D-05"];
    if (g === "Boei") return ["D-01"];
    if (g === "Zetwerk") return /daktrim/i.test(o) ? ["D-02"] : (/boei/i.test(o) ? ["D-01"] : ["W-09"]);
    if (g === "HWA") return ["W-07"];
    if (g === "Schuifpuien") return /OND$|OND,|-OND/.test(pid) ? ["D-04", "W-05"] : ["W-05", "D-01"];
    if (/^Elektra/.test(g)) return ["E-01", "E-03"];
    return ["W-01"];
  }
  function bladOf(r) { return (r && r[9]) || bladenVanRij(r)[0]; }
  function mm(v) { var n = Number(v); if (!isFinite(n)) return String(v); return (Math.round(n * 10) / 10).toString().replace(".", ","); }
  function K(k) { return state.order + ":" + k; }
  function isChk(k) { return !!state.chk[K(k)]; }
  function setChk(k, v) { state.chk[K(k)] = v; }
  function isDone(n) { return !!state.done[K(n)]; }
  function stepDef(n) { return STEPS[(n || state.step) - 1]; }

  function toast(msg) {
    var t = $("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.hidden = true; }, 3200);
  }

  /* ---------------- zaagwerk of kant-en-klare inkoop ----------------
     Kant-en-klaar besteld (niet op de zaagtafel):
     - WSF schroefpalen / schroeffundering (P1..P15)
     - alle elektraregels (spots, kabels, lasdozen, WCD, schakelaar, wandlamp)
     - EPDM-onderuitloop HWA
     - schuifpui-onderdelen met bewerking "Kant-en-klaar" (glas, wielen, eindkapjes, meenemers, borstels, glasdragers)
     Deponti-rails en -geleiders met "Haaks / haaks" worden wel op lengte gezaagd. */
  function isInkoop(r) {
    var g = r[0], o = String(r[1]), bew = String(r[10] || "");
    if (/schroef/i.test(o) && g === "Fundering") return true;
    if (/^Elektra/.test(g)) return true;
    if (g === "HWA" && /uitloop/i.test(o)) return true;
    if (/kant-en-klaar/i.test(bew)) return true;
    // Werkafspraak: Deponti-rails en -geleiders komen op maat in het kant-en-klare schuifpuipakket (open punt Niels).
    if (g === "Schuifpuien") return true;
    // voorbeeldorder zonder bewerkingskolom: zelfde kant-en-klare schuifpui-delen op naam
    if (!bew && g === "Schuifpuien" && /glas \d|loopsysteem|wiel|eindkap|meenemer|borstel|glasdrager|onderprofiel/i.test(o)) return true;
    return false;
  }
  function inkoopIdx() { var out = []; rows().forEach(function (r, i) { if (isInkoop(r)) out.push(i); }); return out; }
  function zaagIdx() { var out = []; rows().forEach(function (r, i) { if (!isInkoop(r)) out.push(i); }); return out; }

  /* ---------------- zaagvolgorde ---------------- */
  function zaagVolgorde() {
    var rs = rows();
    var idx = zaagIdx();
    idx.sort(function (a, b) {
      var ca = ZAAGCATS.map(function (c) { return c.id; }).indexOf(zaagCatVan(rs[a]));
      var cb = ZAAGCATS.map(function (c) { return c.id; }).indexOf(zaagCatVan(rs[b]));
      if (ca !== cb) return ca - cb;
      if (ca === 0) { var pa = /schroef/i.test(rs[a][1]) ? 0 : 1, pb = /schroef/i.test(rs[b][1]) ? 0 : 1; if (pa !== pb) return pa - pb; }
      return a - b;
    });
    return idx;
  }
  /* Profiel uit de naam (bijv. "Vuren 44x70"), zodat dezelfde balksoort samenkomt,
     ook als de gemodelleerde dikte iets afwijkt (HSB-A-OND 44x67 = profiel 44x70).
     Platen, bekleding en glas: werkelijke dikte x breedte. */
  function profielVan(r) {
    var naam = String(r[1] || "");
    var plaat = /^(Bekleding|Dakpakket|Plaatwerk)$/.test(r[0]) || /glas/i.test(naam);
    var m = naam.match(/^(.*?)(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)/i);
    if (!plaat && m) {
      var a = parseFloat(m[2].replace(",", ".")), b = parseFloat(m[3].replace(",", "."));
      return (m[1].trim() + " " + Math.min(a, b) + "x" + Math.max(a, b)).toLowerCase();
    }
    var d = [Number(r[2]) || 0, Number(r[3]) || 0].sort(function (x, y) { return x - y; });
    var basis = m ? m[1].trim() : naam;
    return (basis + " " + d[0] + "x" + d[1]).toLowerCase();
  }
  function profielLabel(r) {
    var p = profielVan(r);
    var m = p.match(/^(.*?)\s(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/);
    if (!m) return String(r[1]);
    var naam = m[1].replace(/\s*\(\s*$/, "").trim();
    if (/^(dakbeschot|dakisolatie|epdm|plafondplaat|sandwichpaneel|osb)/i.test(naam) || /zetwerk|daktrim|profiel \d/i.test(naam)) return String(r[1]);
    naam = naam.charAt(0).toUpperCase() + naam.slice(1);
    return naam + " " + m[2].replace(".", ",") + " × " + m[3].replace(".", ",");
  }
  function kopmaatVan(r) {
    var plaat = /^(Bekleding|Dakpakket|Plaatwerk)$/.test(r[0]) || /glas/i.test(String(r[1]));
    var m = String(r[1] || "").match(/^(.*?)(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)/i);
    var d = [Number(r[2]) || 0, Number(r[3]) || 0].sort(function (x, y) { return x - y; });
    return mm(d[0]) + " × " + mm(d[1]);
  }
  /* Zelfde zaagsnede = zelfde materiaal/profiel, zelfde werkelijke D × B, zelfde lengte, zelfde hoek.
     Werkelijke D × B telt mee: HSB-A-OND is 44 × 67 (geschulpt) en hoort niet bij 44 × 70. */
  function groepSleutel(r) {
    var d = [Number(r[2]) || 0, Number(r[3]) || 0].sort(function (x, y) { return x - y; });
    return profielVan(r) + "|" + d[0] + "x" + d[1] + "|" + (Number(r[4]) || 0) + "|" + String(r[10] || "");
  }
  /* Samengevoegde zaagregels: zelfde profiel + lengte + bewerking.
     Sortering: bouwvolgorde, dan profiel, dan lengte aflopend. */
  function zaagGroepen() {
    var rs = rows();
    var volg = zaagVolgorde();
    var map = {}, groepen = [];
    volg.forEach(function (i) {
      var k = groepSleutel(rs[i]);
      if (!map[k]) { map[k] = { key: k, ids: [], cat: zaagCatVan(rs[i]), prof: profielVan(rs[i]), len: Number(rs[i][4]) || 0 }; groepen.push(map[k]); }
      map[k].ids.push(i);
    });
    var catIx = function (c) { return ZAAGCATS.map(function (x) { return x.id; }).indexOf(c); };
    groepen.sort(function (a, b) {
      return catIx(a.cat) - catIx(b.cat) || (a.prof < b.prof ? -1 : a.prof > b.prof ? 1 : 0) || b.len - a.len;
    });
    return groepen;
  }
  function groepAantal(g) { var rs = rows(); return g.ids.reduce(function (a, i) { return a + (Number(rs[i][5]) || 0); }, 0); }
  function groepOk(g) { return g.ids.every(function (i) { return isChk("z" + i); }); }
  function groepBladen(g) {
    var rs = rows(), out = [];
    g.ids.forEach(function (i) {
      bladenVanRij(rs[i]).forEach(function (b) { if (BLADNAAM[b] && out.indexOf(b) < 0) out.push(b); });
    });
    return out.length ? out : ["W-01"];
  }
  function huidigeGroep() {
    var lijst = zaagLijst();
    if (!lijst.length) return null;
    return lijst[Math.min(state.zpos, lijst.length - 1)];
  }
  function zaagLijst() {
    var all = zaagGroepen();
    if (state.zcat === "alle") return all;
    return all.filter(function (g) { return g.cat === state.zcat; });
  }
  function zaagKlaar() {
    return zaagGroepen().filter(groepOk).length;
  }
  function zaagTotaal() { return zaagGroepen().length; }

  /* ---------------- stapinhoud ---------------- */
  function rijItem(i, prefix) {
    var r = rows()[i];
    return { key: (prefix || "r") + i, row: i, qty: r[5] + "×", label: r[1], pid: partOf(r), maat: mm(r[4]) + " mm", blad: bladOf(r) };
  }
  function rijenWaar(pred) {
    var out = [];
    rows().forEach(function (r, i) { if (pred(r, i)) out.push(i); });
    return out;
  }
  function levSamenvatting(id) {
    var rs = rows().filter(function (r) {
      if (perLeverancier()) {
        if (id === "staal") return r[0] === "Fundering";
        if (id === "epdm") return r[0] === "Zetwerk" || r[0] === "HWA" || /EPDM/i.test(r[1]);
        if (id === "deponti") return r[0] === "Schuifpuien";
      }
      return levVan(r) === id;
    });
    var stuks = rs.reduce(function (a, r) { return a + (Number(r[5]) || 0); }, 0);
    return rs.length + " regels · " + stuks + " stuks";
  }

  function stapItems(n) {
    var items = [];
    var g = function (r) { return r[0]; };
    if (n === 1 || n === 2) {
      LEV.forEach(function (l) {
        items.push({ key: (n === 1 ? "best-" : "gel-") + l.id, lev: l.id, qty: "", label: l.naam, sub: l.wie + " · " + levSamenvatting(l.id), datum: n === 1 });
      });
      var ink = inkoopIdx();
      if (ink.length) items.push({ key: "kop-" + n, kop: true, label: "Kant-en-klare inkoopartikelen · " + ink.length + " regels (niet zagen)" });
      ink.forEach(function (i) {
        var it = rijItem(i, n === 1 ? "bink-" : "gink-");
        it.inkoop = true;
        items.push(it);
      });
      return items;
    }
    if (n === 4) {
      if (WT.onderdelenregister) {
        [
          ["kop-4-kol", "Kolommen", function (r) { return g(r) === "Kolommen"; }],
          ["kop-4-a", "HSB-achterwand · W-03", function (r) { return g(r) === "HSB-Wanden" && !/^HSB-L-/.test(r[7]); }],
          ["kop-4-l", "HSB-linkerwand · W-06 · dicht 130 mm", function (r) { return g(r) === "HSB-Wanden" && /^HSB-L-/.test(r[7]); }]
        ].forEach(function (k) {
          var ix = rijenWaar(k[2]);
          if (!ix.length) return;
          items.push({ key: k[0], kop: true, label: k[1] });
          ix.forEach(function (i) { items.push(rijItem(i)); });
        });
      } else rijenWaar(function (r) { return g(r) === "HSB-Wanden" || g(r) === "Kolommen"; }).forEach(function (i) { items.push(rijItem(i)); });
    } else if (n === 5) {
      rijenWaar(function (r) { return g(r) === "Dakconstructie" || (g(r) === "Dakpakket" && !/plafond/i.test(r[1])) || (g(r) === "Zetwerk" && /daktrim/i.test(r[1])) || (g(r) === "HWA" && /uitloop/i.test(r[1])); })
        .forEach(function (i) { items.push(rijItem(i)); });
    } else if (n === 6) {
      rijenWaar(function (r) { return /^Elektra/.test(g(r)) && /kabel|lasdoos/i.test(r[1]); }).forEach(function (i) { items.push(rijItem(i)); });
      items.push({ key: "x6-doorvoer", qty: "", label: "Doorvoeren in wand- en dakspouw gemaakt en kabels vastgezet", sub: "Spouw blijft open tot na de controle" });
    } else if (n === 7) {
      rijenWaar(function (r) {
        return (g(r) === "Dakpakket" && /plafond/i.test(r[1])) || g(r) === "Plaatwerk" || g(r) === "Bekleding" || g(r) === "Boei" ||
          (g(r) === "Zetwerk" && !/daktrim/i.test(r[1])) || (g(r) === "HWA" && !/uitloop/i.test(r[1]));
      }).forEach(function (i) { items.push(rijItem(i)); });
    } else if (n === 8) {
      rijenWaar(function (r) { return g(r) === "Schuifpuien"; }).forEach(function (i) { items.push(rijItem(i)); });
    } else if (n === 9) {
      items.push({ key: "kop-9a", kop: true, label: "Elektra afmonteren" });
      rijenWaar(function (r) { return /^Elektra/.test(g(r)) && !/kabel|lasdoos/i.test(r[1]); }).forEach(function (i) { items.push(rijItem(i)); });
      items.push({ key: "x9-test", qty: "", label: "Functietest: spots, WCD's, schakelaar en wandlampen werken", sub: "Vóór transport naar de klant" });
      items.push({ key: "kop-9b", kop: true, label: "Transportklaar maken · bus naar de klant" });
      [
        { key: "pak-fund", qty: "", label: "Schroefpalen en funderingsbalken (worden bij de klant geplaatst)", sub: levSamenvatting("staal") },
        { key: "pak-hal", qty: "", label: "Gemonteerde overkapping uit de hal, geborgd voor transport" },
        { key: "pak-pui", qty: "", label: "Losse Deponti-onderdelen en glas, beschermd", sub: levSamenvatting("deponti") },
        { key: "pak-zet", qty: "", label: "Los zetwerk, EPDM-resten en HWA-delen", sub: levSamenvatting("epdm") },
        { key: "pak-bev", qty: "", label: "Bevestigingsmateriaal: schroeven, bouten M24, kit en lijm" },
        { key: "pak-ger", qty: "", label: "Gereedschap, waterpas en rolmaat voor de kruismaat" }
      ].forEach(function (x) { items.push(x); });
    } else if (n === 10) {
      rijenWaar(function (r) { return g(r) === "Fundering"; }).forEach(function (i) { items.push(rijItem(i)); });
    } else if (n === 11) {
      items = [
        { key: "pl-1", qty: "1×", label: "Gemonteerde overkapping uit de hal op de fundering plaatsen" },
        { key: "pl-2", qty: "", label: "Verankeren op de funderingsbalken en schroefpaalflenzen", sub: levSamenvatting("staal") },
        { key: "pl-3", qty: "", label: "Waterpas en haaks stellen" },
        { key: "pl-4", qty: "", label: "Losse Deponti-schuifpuien en glas plaatsen als die los zijn aangevoerd", sub: levSamenvatting("deponti") },
        { key: "pl-5", qty: "", label: "Hoofdvoeding aansluiten", sub: "YMvK-as 3x2,5 mm² grondkabel · ELK-GROND" }
      ];
    }
    return items;
  }

  function stapTelling(n) {
    if (n === 3) return { ok: zaagKlaar(), tot: zaagTotaal() };
    if (n === 12) {
      var o = oplData();
      return { ok: (o.fotos.length ? 1 : 0) + (o.sig ? 1 : 0), tot: 2 };
    }
    var it = stapItems(n).filter(function (x) { return !x.kop; });
    return { ok: it.filter(function (x) { return isChk(x.key); }).length, tot: it.length };
  }

  /* ---------------- bladen ---------------- */
  function huidigBlad() {
    var st = stepDef();
    if (state.step === 3) {
      var g = huidigeGroep();
      if (!g) return "W-01";
      var bl = groepBladen(g);
      if (state.zblad && bl.indexOf(state.zblad) >= 0) return state.zblad;
      return bl[0];
    }
    var k = K(state.step);
    var b = state.blad[k];
    if (b && st.bladen.some(function (x) { return x[0] === b; })) return b;
    return st.bladen.length ? st.bladen[0][0] : "W-01";
  }

  /* Markering = uitsluitend de geometrie van het onderdeel zelf.
     werktekeningen/overlays/<blad>.json: { Part_ID: [[x, y], ...] } in bladpixels bij 200 dpi.
     Een onderdeel kan ook meerdere polygonen hebben (meerdere aanzichten).
     Zonder overlay wordt niets gemarkeerd; nooit tekstlabels. */
  var OVERLAYS = {};
  var overlayLaden = {};
  var overlayMis = {};
  var OVERLAY_META = ["dpi", "width", "height", "breedte", "hoogte", "sheet", "blad"];

  function polygoonLijst(v) {
    if (v && !Array.isArray(v) && typeof v === "object") {
      v = v.polygons || v.polygonen || v.polygon || v.points || [];
    }
    if (!Array.isArray(v) || !v.length) return [];
    var norm = function (q) {
      if (Array.isArray(q) && q.length >= 2 && typeof q[0] === "number" && typeof q[1] === "number" && isFinite(q[0]) && isFinite(q[1])) return [q[0], q[1]];
      if (q && typeof q === "object" && typeof q.x === "number" && typeof q.y === "number" && isFinite(q.x) && isFinite(q.y)) return [q.x, q.y];
      return null;
    };
    if (norm(v[0])) {
      var pts = v.map(norm);
      return pts.length >= 3 && pts.every(Boolean) ? [pts] : [];
    }
    var uit = [];
    v.forEach(function (x) { if (x && typeof x === "object") uit = uit.concat(polygoonLijst(x)); });
    return uit;
  }
  function zetOverlay(blad, d) {
    var out = Object.create(null);
    if (d && typeof d === "object" && !Array.isArray(d)) {
      ["parts", "onderdelen", "overlays"].some(function (k) {
        if (d[k] && typeof d[k] === "object" && !Array.isArray(d[k])) { d = d[k]; return true; }
        return false;
      });
      Object.keys(d).forEach(function (pid) {
        if (pid.charAt(0) === "_" || OVERLAY_META.indexOf(pid) >= 0) return;
        var ps = polygoonLijst(d[pid]);
        if (ps.length) out[pid] = ps;
      });
    }
    OVERLAYS[blad] = out;
  }
  function laadOverlay(blad) {
    var pad = WT.overlays && WT.overlays[blad];
    if (!pad || overlayLaden[blad]) return;
    overlayLaden[blad] = true;
    var klaar = function (d) {
      zetOverlay(blad, d);
      if (huidigBlad() === blad) vernieuwOverlays();
    };
    var reserv = function () {
      if (WT.overlay_data && WT.overlay_data[blad]) klaar(WT.overlay_data[blad]);
      else { overlayMis[blad] = true; klaar(null); }
    };
    if (location.protocol === "file:" || !window.fetch) { reserv(); return; }
    fetch(pad + "?v=" + VERSIE).then(function (res) {
      if (!res.ok) throw new Error("overlay " + res.status);
      return res.json();
    }).then(klaar).catch(reserv);
  }
  // Synchronously use the saved copy shipped with the same manifest until the JSON has loaded.
  function markeringen(blad, pid) {
    if (!isRev8c() || !WT.overlays || !WT.overlays[blad]) return [];
    if (!OVERLAYS[blad]) {
      if (WT.overlay_data && WT.overlay_data[blad]) zetOverlay(blad, WT.overlay_data[blad]);
      else return [];
    }
    return Object.prototype.hasOwnProperty.call(OVERLAYS[blad], pid) ? OVERLAYS[blad][pid] : [];
  }
  function rijOpBlad(r, blad) {
    return !!r && pidLijst(r).some(function (pid) { return markeringen(blad, pid).length > 0; });
  }
  function stapRijen(n) {
    var blad = huidigBlad();
    if (n === 3) { var g = huidigeGroep(); return g ? g.ids.slice() : []; }
    if (n === 1 || n === 2) return [];
    if (n === 11) return rijenWaar(function (r) { return r[0] !== "Fundering"; });
    if (n === 12) return rijenWaar(function () { return true; });
    var res = [];
    stapItems(n).forEach(function (it) {
      if (it.row === undefined) return;
      var r = rows()[it.row], ids = pidLijst(r);
      var links = ids.length && ids.every(function (pid) { return /^(HSB-L-|SW-L-|ZET-SW-OND-L)/.test(pid); });
      if (WT.onderdelenregister && (n === 4 || n === 7)) {
        if (blad === "W-06" && !links) return;
        if (blad === "W-03" && links) return;
      }
      res.push(it.row);
    });
    return res;
  }
  function overlaySvg(blad, selRow, klikbaar) {
    var rs = rows(), m = bladMeta(blad);
    var schaal = (Number(WT.overlay_dpi) || 200) / 200;
    var bw = Math.round(m.w * schaal), bh = Math.round(m.h * schaal);
    if (schaal === 1) { bw = m.w; bh = m.h; }
    var h = '<svg class="hl-overlay" data-overlay="' + esc(blad) + '" viewBox="0 0 ' + bw + " " + bh + '" preserveAspectRatio="none">';
    var punten = function (z) { return z.map(function (q) { return q[0] + "," + q[1]; }).join(" "); };
    var opp = function (z) {
      var a = 0;
      for (var i = 0; i < z.length; i++) { var q = z[i], t = z[(i + 1) % z.length]; a += q[0] * t[1] - t[0] * q[1]; }
      return Math.abs(a / 2);
    };
    if (klikbaar) {
      var zones = [];
      rs.forEach(function (r, i) {
        pidLijst(r).forEach(function (pid) {
          markeringen(blad, pid).forEach(function (z) { zones.push({ i: i, pid: pid, z: z, a: opp(z), naam: r[1] }); });
        });
      });
      zones.sort(function (a, b) { return b.a - a.a; });
      zones.forEach(function (q) {
        h += '<polygon class="hl-zone" data-zone="' + q.i + '" data-pid="' + esc(q.pid) + '" points="' + punten(q.z) + '"><title>' + esc(q.pid + " · " + q.naam) + "</title></polygon>";
      });
    }
    var selIds = Array.isArray(selRow) ? selRow : (selRow !== null && selRow !== undefined && rs[selRow] ? [selRow] : []);
    var gezien = {};
    selIds.forEach(function (si) {
      if (!rs[si]) return;
      pidLijst(rs[si]).forEach(function (pid) {
        if (gezien[pid]) return;
        gezien[pid] = 1;
        markeringen(blad, pid).forEach(function (z) {
          h += '<polygon class="hl-on" data-pid="' + esc(pid) + '" points="' + punten(z) + '"/>';
        });
      });
    });
    return h + "</svg>";
  }
  function tekeningSelectie() {
    return state.step === 3 ? geselecteerdeRij() : (state.sel !== null && state.sel !== undefined ? geselecteerdeRij() : stapRijen(state.step));
  }
  function vernieuwOverlays() {
    var blad = huidigBlad(), sel = tekeningSelectie();
    document.querySelectorAll("#drawPane .hl-overlay").forEach(function (el) { el.outerHTML = overlaySvg(blad, sel, state.step !== 3); });
    var lb = $("revitLightbox");
    if (lb && !lb.hidden) zetLightboxOverlay();
    var badge = document.querySelector("#drawPane .lichtop");
    if (badge && (state.step === 3 || (state.sel !== null && state.sel !== undefined))) {
      var nieuw = selectieBadge(blad, sel);
      if (nieuw) badge.outerHTML = nieuw;
    }
  }
  function selectieBadge(blad, sel) {
    var rs = rows();
    var selArr = Array.isArray(sel) ? sel : (sel !== null && sel !== undefined && rs[sel] ? [sel] : []);
    if (!selArr.length) return "";
    var zichtbaar = [];
    selArr.forEach(function (si) {
      if (rs[si]) pidLijst(rs[si]).forEach(function (pid) {
        if (markeringen(blad, pid).length && zichtbaar.indexOf(pid) < 0) zichtbaar.push(pid);
      });
    });
    // Geen geometrie: geen suggestie dat er iets oplicht.
    if (!zichtbaar.length) return '<span class="lichtop" hidden></span>';
    var tekst = idBereik(zichtbaar.join(", "));
    var kort = zichtbaar.length > 3 ? zichtbaar.length + " onderdelen" : tekst;
    return '<span class="lichtop" title="' + esc(zichtbaar.join(", ")) + '">Oranje: ' + esc(kort) + "</span>";
  }

  function geselecteerdeRij() {
    if (state.step === 3) {
      var g = huidigeGroep();
      if (!g) return null;
      return g.ids.slice();
    }
    return state.sel;
  }

  /* Tekenvlak stap 1/2: leesbaar inkoopoverzicht uit dezelfde zaaglijst (window.ZAAGLIJSTEN).
     Aansluitpunt nieuwe tekeninggenerator (werktekeningen/out/r*): zodra die sheets bestaan,
     levert bladSrc() hieronder de nieuwe bladen in plaats van de rev8c-export. */
  function inkoopCompact() {
    return window.innerWidth > 700 && (window.innerWidth <= 1100 || window.innerHeight <= 680);
  }
  function inkoopOverzichtHtml() {
    var compact = inkoopCompact();
    return '<div class="inkoop' + (compact ? ' ink-compact' : '') + '" id="inkoop"><div class="ink-col"></div><div class="ink-col"></div></div>' +
      (compact ? '<div class="ink-legenda"><span><b>Z</b> zagen</span><span><b>K</b> kant-en-klaar</span><span><b class="ink-ster">*</b> open punt Niels: rails op maat geleverd?</span><span>maten in mm</span><span>Vu = vuren · Alu = aluminium · fund. = fundering · sp. = spoor · bov. = boven · ond. = onder</span></div>' : '');
  }
  function inkoopKort(t) {
    return String(t)
      .replace(/^Deponti Fiano /, "Deponti ")
      .replace(/ \(RAL 7016 HPS\)/g, "")
      .replace(/ wand 5 mm/, "")
      .replace(/Geanodiseerde /, "")
      .replace(/Aluminium Onderprofiel \/ Glasdrager/, "Glasdrager")
      .replace(/ \(exact type open punt Niels\)/, " (type: open punt)")
      .replace(/Douglas halfhoutrabat 18x190 verticaal/, "Douglas halfhoutrabat verticaal")
      .replace(/ \(pasplank 154mm\)/, " (pasplank)")
      .replace(/ \(werkend 170 mm\)/, " (werkend 170)")
      .replace(/^Vuren (\d+x\d+) /, "Vuren ")
      .replace(/ funderingsbalk \((\d)-sporig\)/, " fund.balk $1-sp.")
      .replace(/^WSF Schroeffundering LGT /, "WSF schroefpaal ")
      .replace(/x3mm M24$/, "")
      .replace(/ \(#\d+ RAL 7016 HPS\)/, "")
      .replace(/^EMhub inbouwspot O61 mm \(zaagmaat O53 mm, IP44\)/, "EMhub inbouwspot")
      .replace(/ \(centraaldoos dakspouw\)/, "")
      .replace(/ \((\d+) mm\)$/, "");
  }
  function inkoopAfkort(t) {
    return inkoopAfkortBasis(t)
      .replace(/^Douglas halfhoutrab.*\(pasplank\).*$/, "Douglas pasplank")
      .replace(/^Douglas halfhoutrab.*$/, "Douglas halfhout.")
      .replace(/bov\.rail-achterhout/, "bov.rail-achterh.")
      .replace(/^Plafondplaat Okoume wit 12mm.*/, "Plafondplaat Okoume")
      .replace(/^Alu koker 60x110 wand 5 mm fund\.balk/, "Alu koker fund.balk")
      .replace(/Eindkapje glasdr\..*/, "Eindkapje glasdr.");
  }
  function inkoopAfkortBasis(t) {
    return inkoopKort(t)
      .replace(/^Vuren /, "Vu ")
      .replace(/^Aluminium /, "Alu ")
      .replace(/^Deponti /, "")
      .replace(/^Douglas halfhoutrabat verticaal/, "Douglas halfhout.")
      .replace(/^Douglas (\d+x\d+) verticaal/, "Douglas")
      .replace(/^Douglas \d+x\d+ verticaal \(pasplank\)/, "Douglas pasplank")
      .replace(/^WSF Schroefpaal (O76x\d+).*?$/, "WSF schroefpaal $1")
      .replace(/Aluminium koker/, "Alu koker")
      .replace(/funderingsbalk/, "fund.balk")
      .replace(/bovenrail-achterhout/, "bov.rail-achterhout")
      .replace(/tussenregel/, "tussenregel")
      .replace(/afschotlat/, "afschotlat")
      .replace(/afschot\)/g, ")")
      .replace(/Bovengeleider/, "Bov.geleider")
      .replace(/Zijgeleider U-profiel/, "Zijgeleider")
      .replace(/-sporig/g, "-sp.")
      .replace(/-spoor/g, "-sp.")
      .replace(/ \(\d+x\d+(?:x\d+)?(?:mm)?\)/g, "")
      .replace(/ \(werkend 170\)/, "")
      .replace(/EPDM 2mm omslag bovenop dakrand/, "EPDM omslag dakrand")
      .replace(/EPDM 2mm opstand omhoog/, "EPDM opstand")
      .replace(/EPDM 2mm/, "EPDM")
      .replace(/EPDM dakbedekking 2mm/, "EPDM dakbedekking")
      .replace(/ in holle hoekkolom/, "")
      .replace(/^HWA Regenpijp O80 mm \(in hoekkolom RA\)/, "HWA regenpijp O80 (RA)")
      .replace(/^Dakbeschot OSB3 18mm/, "Dakbeschot OSB3")
      .replace(/^Dakisolatie PIR 20mm/, "Dakisolatie PIR")
      .replace(/^Sandwichpaneel 60mm/, "Sandwichpaneel")
      .replace(/^OSB Boeiplaat 18mm/, "OSB boeiplaat")
      .replace(/^Schuifpui Glas 10mm/, "Schuifpui glas")
      .replace(/^Attema AK1 IP65 lasdoos zwart.*/, "Attema AK1 lasdoos")
      .replace(/^EMhub inbouwspot.*/, "EMhub inbouwspot")
      .replace(/^Niko Hydro IP55 dubbele WCD/, "Niko dubbele WCD")
      .replace(/^Niko Hydro IP55 lichtschakelaar/, "Niko schakelaar")
      .replace(/ \(type open punt Niels\)/, " (type open)")
      .replace(/Eindkapje Glasdrager/, "Eindkapje glasdr.")
      .replace(/RVS Loopsysteem \(wiel\)/, "RVS loopwiel")
      .replace(/Afsluitborstel U-profiel.*/, "Afsluitborstel")
      .replace(/Sandwich Onder-U-profiel.*/, "Sandwich ond.U")
      .replace(/^Alu (Boei-zetwerk|Daktrim|Kolom-zetwerk) [\d-]+$/, "Alu $1");
  }
  function isOpenRail(r) {
    return r[0] === "Schuifpuien" && /rail|geleider/i.test(r[1]) && !/glasdrager|borstel/i.test(r[1]);
  }
  function inkoopEenhedenKort() {
    var rs = rows(), out = [];
    var compact = inkoopCompact();
    LEV.forEach(function (l) {
      var idx = [];
      rs.forEach(function (r, i) { if (levVan(r) === l.id) idx.push(i); });
      if (!idx.length) return;
      var stuks = idx.reduce(function (a, i) { return a + (Number(rs[i][5]) || 0); }, 0);
      var naam = l.naam;
      if (compact && l.id === "deponti") naam = "Deponti schuifpuien";
      var aantalTekst = compact ? idx.length + " regels · " + stuks + " st" : idx.length + " regels · " + stuks + " stuks";
      out.push({ kop: true, lev: l.id, html: '<div class="ink-h" data-lev="' + l.id + '" title="' + esc(naam) + '"><h3>' + esc(naam) + ' <small>' + aantalTekst + "</small></h3></div>" });
      var groepen = [], gmap = {};
      idx.forEach(function (i) {
        var r = rs[i];
        var gk = [r[1], mm(r[2]), mm(r[3]), isInkoop(r) ? 1 : 0].join("|");
        if (!gmap[gk]) { gmap[gk] = { rijen: [] }; groepen.push(gmap[gk]); }
        gmap[gk].rijen.push(i);
      });
      groepen.forEach(function (gp) {
        var i = gp.rijen[0];
        var ink = isInkoop(rs[i]);
        var r = rs[i];
        if (gp.rijen.length > 1) {
          var tot = gp.rijen.reduce(function (a, j) { return a + (Number(rs[j][5]) || 0); }, 0);
          var delen = gp.rijen.map(function (j) { return rs[j][5] + "×" + mm(rs[j][4]); }).join(", ");
          var kk2 = compact
            ? '<span class="' + (ink ? "ink-kk" : "ink-zg") + '" title="' + (ink ? "kant-en-klaar" : "zagen") + '">' + (ink ? "K" : "Z") + "</span>"
            : (ink ? '<span class="ink-kk">kant-en-klaar</span>' : '<span class="ink-zg">zagen</span>');
          var open2 = isOpenRail(r);
          var noot2 = open2 ? (compact ? ' <b class="ink-ster" title="open punt Niels: rails op maat geleverd?">*</b>' : '<span class="ink-open">open punt Niels: op maat geleverd?</span>') : "";
          var maat2 = mm(r[2]) + "×" + mm(r[3]) + " · lengtes " + delen;
          out.push({ kop: false, lev: l.id, html: '<div class="ink-rij ink-groep" title="' + esc(r[1]) + '"><span class="ink-q">' + tot + '×</span><span class="ink-o">' + esc(String(r[1])) + noot2 + '<small class="ink-len">' + esc(maat2) + "</small></span>" +
            '<span class="ink-m"></span><span>' + kk2 + "</span></div>" });
          return;
        }
        var kk = compact
          ? '<span class="' + (ink ? "ink-kk" : "ink-zg") + '" title="' + (ink ? "kant-en-klaar" : "zagen") + '">' + (ink ? "K" : "Z") + "</span>"
          : (ink ? '<span class="ink-kk">kant-en-klaar</span>' : '<span class="ink-zg">zagen</span>');
        var open = isOpenRail(r);
        var noot = open ? (compact ? ' <b class="ink-ster" title="open punt Niels: rails op maat geleverd?">*</b>' : '<span class="ink-open">open punt Niels: op maat geleverd?</span>') : "";
        var naamR = String(r[1]);
        var d = mm(r[2]), br = mm(r[3]), le = mm(r[4]);
        var maat = compact ? d + "×" + br + "×" + le : d + " × " + br + " × " + le;
        out.push({ kop: false, lev: l.id, html: '<div class="ink-rij" title="' + esc(r[1]) + '"><span class="ink-q">' + esc(r[5]) + '×</span><span class="ink-o">' + esc(naamR) + noot + "</span>" +
          '<span class="ink-m">' + maat + "</span><span>" + kk + "</span></div>" });
      });
    });
    return out;
  }

  /* Inkoopoverzicht: geen scroll; rest op volgende pagina. Compact scherm: maximaal 2 pagina's proberen. */
  function inkoopPagineren() {
    var box = $("inkoop");
    if (!box) return;
    // reserveer vooraf de ruimte voor de paginaknoppen
    var voorSlot = $("drawPane").querySelector(".bladnaam");
    if (voorSlot) {
      voorSlot.querySelectorAll(".zpager").forEach(function (el) { el.remove(); });
      voorSlot.insertAdjacentHTML("beforeend", '<span class="zpager"><button type="button" class="pg">‹</button> 1/1 <button type="button" class="pg">›</button></span>');
    }
    var compact = box.classList.contains("ink-compact");
    var nCols = compact ? 2 : (box.clientWidth >= 1180 ? 3 : 2);
    var eenh = inkoopEenhedenKort();

    function verdeel(n) {
      var gap = compact ? 12 : 14;
      box.style.gap = gap + "px";
      box.innerHTML = "";
      for (var c = 0; c < n; c++) box.insertAdjacentHTML("beforeend", '<div class="ink-col"></div>');
      var colW = Math.floor((box.clientWidth - gap * (n - 1)) / n);
      var meas = document.createElement("div");
      meas.className = "ink-col";
      meas.style.cssText = "position:absolute;visibility:hidden;left:0;top:0";
      meas.style.width = colW + "px";
      box.appendChild(meas);
      eenh.forEach(function (e) { meas.insertAdjacentHTML("beforeend", e.html); });
      var hs = Array.prototype.map.call(meas.children, function (c) { return c.getBoundingClientRect().height; });
      meas.remove();
      var reserve = compact ? 6 : 12;
      var avail = box.clientHeight - reserve - (typeof inkReserve === 'number' ? inkReserve : 0);
      var headH = 0;
      eenh.forEach(function (e, i) { if (e.kop) headH = Math.max(headH, hs[i]); });
      function leeg() { var a = []; for (var k = 0; k < n; k++) a.push([]); return a; }
      var pages = [], col = 0, used = 0, cur = leeg();
      var kopMarge = compact ? 4 : 8;
      function nieuw() { pages.push(cur); cur = leeg(); col = 0; used = 0; }
      for (var i = 0; i < eenh.length; i++) {
        var e = eenh[i];
        var marge = e.kop ? kopMarge : 0;
        var need = hs[i] + marge + (e.kop && i + 1 < eenh.length ? hs[i + 1] : 0);
        if (used > 0 && used + need > avail) {
          if (col < n - 1) { col++; used = 0; } else nieuw();
        }
        if (!e.kop && cur[col].length === 0 && i > 0 && !eenh[i - 1].kop) {
          var l = LEV.filter(function (x) { return x.id === e.lev; })[0];
          cur[col].push('<div class="ink-h vervolg"><h3>' + esc(l.naam) + " <small>(vervolg)</small></h3></div>");
          used += headH;
        }
        if (cur[col].length) used += marge;
        cur[col].push(e.html);
        used += hs[i];
      }
      pages.push(cur);
      return pages;
    }

    var pages = verdeel(nCols);
    if (compact) box.classList.add("ink-smal");
    // kies het aantal kolommen met de minste pagina's; bij gelijk aantal de breedste kolommen
    var kandidaten = compact ? [3, 4, 5, 6] : [2, 3, 4];
    kandidaten.forEach(function (n) {
      var proef = verdeel(n);
      if (proef.length < pages.length) { pages = proef; nCols = n; }
    });
    // laatste controle: als een kolom door afronding toch te vol is, verdeel opnieuw met minder hoogte
    var testCols = box.querySelectorAll(".ink-col");
    var teVol = function () {
      var actueleCols = box.querySelectorAll(".ink-col");
      for (var pi = 0; pi < pages.length; pi++) {
        for (var ci = 0; ci < nCols; ci++) {
          actueleCols[ci].innerHTML = pages[pi][ci].join("");
          var br = box.getBoundingClientRect();
          var last = actueleCols[ci].lastElementChild;
          if (last && (last.getBoundingClientRect().bottom > br.bottom + 0.5 || actueleCols[ci].scrollHeight > actueleCols[ci].clientHeight + 1)) return true;
        }
      }
      return false;
    };
    var extraMarge = 0;
    var inkReserve = 0;
    while (teVol() && extraMarge < 160) {
      extraMarge += 20;
      inkReserve = extraMarge;
      pages = verdeel(nCols);
    }
    var key = "ink" + state.step;
    var p = Math.max(0, Math.min(state.pages[key] || 0, pages.length - 1));
    state.pages[key] = p;
    var cols = box.querySelectorAll(".ink-col");
    for (var k3 = 0; k3 < nCols; k3++) cols[k3].innerHTML = pages[p][k3].join("");
    var slot = $("drawPane").querySelector(".bladnaam");
    if (slot) slot.querySelectorAll(".zpager").forEach(function (el) { el.remove(); });
    if (slot && pages.length > 1) slot.insertAdjacentHTML("beforeend", '<span class="zpager"><button type="button" class="pg" data-inkpg="-1"' + (p <= 0 ? " disabled" : "") + '>‹</button> ' + (p + 1) + "/" + pages.length + ' <button type="button" class="pg" data-inkpg="1"' + (p >= pages.length - 1 ? " disabled" : "") + ">›</button></span>");
  }

  function elementVan(st) {
    if (st.n === 3) {
      var catsA = zaagCatsActief();
      var c = catsA.some(function (x) { return x.id === state.zcat; }) ? state.zcat : (catsA[0] && catsA[0].id);
      return { fund: "Fundering – funderingsbalken (worden bij de klant geplaatst)", hsb: WT.onderdelenregister ? "HSB-achterwand, HSB-linkerwand · kolommen" : "Element A – achterwand (HSB-frame) · kolommen",
        dak: "Element D – dak (balklaag en dakrand)", plafond: "Plafond en Element A – sandwichpanelen", bekleding: "Element A – achterwand (Douglas-bekleding)",
        boei: "Boei en zetwerk rondom", pui: "Element B/C – schuifpuien", elektra: "Elektra" }[c] || "Alle elementen";
    }
    if (WT.onderdelenregister) {
      var b = huidigBlad();
      if ((st.n === 4 || st.n === 7) && b === "W-06") return "Element C – linkerwand · HSB 44×70 + sandwich 60 = 130 mm";
      if (st.n === 4 && b === "W-03") return "Element A – achterwand · HSB-frame · kolommen";
      if (st.n === 4 && (b === "D-03" || b === "D-05")) return st.element;
    }
    return st.element || "";
  }

  function renderDraw() {
    var st = stepDef();
    var blad = huidigBlad();
    var m = bladMeta(blad);
    var sel = geselecteerdeRij();
    var rs = rows();
    var sw = "";
    var lijst = st.bladen;
    if (state.step === 3) {
      var gg = huidigeGroep();
      lijst = (gg ? groepBladen(gg) : []).map(B);
    }
    if ((state.step === 1 || state.step === 2)) lijst = [];
    if (lijst.length > 1) {
      sw = '<div class="blad-sw" role="tablist" aria-label="Bladen van deze stap">' + lijst.map(function (b) {
        var attr = state.step === 3 ? "data-zblad" : "data-blad";
        return '<button type="button" role="tab" class="blad-sw-btn' + (b[0] === blad ? " on" : "") + '" ' + attr + '="' + b[0] + '" aria-selected="' + (b[0] === blad) + '" title="' + esc(b[0] + " " + b[1]) + '" aria-label="' + esc(b[0] + " " + b[1]) + '"><b>' + b[0] + '</b><span class="blad-sw-naam"> ' + esc(b[1]) + "</span></button>";
      }).join("") + "</div>";
    }
    var info = "Blad " + m.code + " · " + m.naam;
    var licht = "";
    if (state.step !== 1 && state.step !== 2) {
      laadOverlay(blad);
      if (state.step === 3 || (sel !== null && sel !== undefined)) licht = selectieBadge(blad, sel);
    }
    var el = elementVan(st);
    var kop = '<div class="dhead"><h1><span class="stapnr">Stap ' + st.n + " van 12</span> · " + esc(st.titel) + '</h1>' +
      (el ? '<div class="element-kop">' + esc(el) + "</div>" : "") +
      '<div class="bladnaam">' + ((state.step === 1 || state.step === 2) ? "<span class=\"ink-bron\">Inkoopoverzicht uit de zaaglijst · tekeningen generator " + esc(WT.ronde || "") + "</span>" : '<span class="blad-info">' + esc(info) + "</span>") + licht + "</div></div>";
    if (state.step === 1 || state.step === 2) {
      $("drawPane").innerHTML = kop + inkoopOverzichtHtml();
      inkoopPagineren();
      return;
    }
    var ov = overlaySvg(blad, tekeningSelectie(), state.step !== 3);
    function cropHtml(id, extraClass) {
      return '<div class="sheet-box geknipt' + (extraClass ? " " + extraClass : "") + '"' + (id ? ' id="' + id + '"' : '') + ' title="Tik voor het volledige blad ' + esc(m.code) + '">' +
        '<div class="sheet-inner">' +
        '<img class="revit-sheet"' + (id ? ' id="sheetImg"' : '') + ' src="' + bladSrc(m.src) + '" alt="Werktekening ' + esc(m.code + " " + m.naam) + '" draggable="false">' +
        (extraClass === "gemaskeerd" && m.masker ? '<div class="sheet-masker" style="left:' + m.masker[0] + '%;top:' + m.masker[1] + '%;width:' + m.masker[2] + '%;height:' + m.masker[3] + '%"></div>' : '') +
        ov + '</div></div>';
    }
    var notes = (m.notities || []);
    var notitieHtml = '<p>' + notes.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</p>';
    if (m.code === "W-01" && m.hoofd && m.tabel && window.innerWidth > 700) {
      var open = !stripDicht;
      $("drawPane").innerHTML = kop + sw +
        '<div class="sheet-stage indeling-strip' + (open ? "" : " strip-dicht") + '"><div class="sheet-main">' + cropHtml("sheetBox", "gemaskeerd") + '</div>' +
        '<div class="sheet-extra sheet-strip"><div class="sheet-notes"><button type="button" class="strip-knop" data-strip="1" aria-expanded="' + open + '" aria-label="' + (open ? "Werkplaatsinformatie inklappen" : "Werkplaatsinformatie uitklappen") + '" title="' + (open ? "Werkplaatsinformatie inklappen" : "Werkplaatsinformatie uitklappen") + '">' +
        (open ? '<span>Werkplaatsinformatie</span><b>›</b>' : '<span class="strip-verticaal">‹ Werkplaatsinformatie</span>') + '</button>' +
        '<div class="strip-inhoud"' + (open ? "" : " hidden") + '><div class="sheet-sub">' + cropHtml("") + '</div>' + notitieHtml + '</div></div></div></div>';
      fitSheet();
      return;
    }
    if (kleinPalenblad(m)) {
      $("drawPane").innerHTML = kop + sw +
        '<div class="sheet-stage indeling-palen"><div class="sheet-main">' + cropHtml("sheetBox") + '</div>' +
        '<div class="palen-strook"><div class="palen-tabellen">' +
        [0, 1].map(function () { return '<div class="palen-helft"><div class="palen-kop">' + cropHtml("") + '</div><div class="palen-rijen">' + cropHtml("") + '</div></div>'; }).join("") +
        '</div><div class="sheet-extra"><div class="sheet-sub" hidden></div><div class="sheet-notes"><strong>Werkplaatsinformatie</strong>' + notitieHtml + '</div></div></div></div>';
      fitSheet();
      return;
    }
    $("drawPane").innerHTML = kop + sw +
      '<div class="sheet-stage"><div class="sheet-main">' + cropHtml("sheetBox") + '</div>' +
      '<div class="sheet-extra" hidden><div class="sheet-sub">' + cropHtml("") + '</div>' +
      '<div class="sheet-notes"><strong>Werkplaatsinformatie · ' + esc(m.code) + ' <span class="tik-vol">· tik op de tekening voor het volledige blad</span></strong>' +
      notitieHtml + '</div></div></div>';
    fitSheet();
  }

  var stripDicht = false;
  function kleinPalenblad(m) {
    return m.code === "W-02" && m.delen && m.delen.length === 2 && m.tabel && m.tabelKop && m.tabelDelen &&
      window.innerWidth > 700;
  }
  function pasMaat(m, c, w, h) {
    var r = (m.w / m.h) * c[2] / c[3];
    var fw = Math.max(1, w), fh = fw / r;
    if (fh > h) { fh = Math.max(1, h); fw = fh * r; }
    return { w: fw, h: fh, schaal: fw / (c[2] / 100) };
  }

  function zetUitsnede(box, m, c, w, h) {
    var inner = box.querySelector(".sheet-inner");
    box.style.aspectRatio = "auto";
    box.style.width = Math.floor(w) + "px";
    box.style.height = Math.floor(h) + "px";
    inner.style.width = (10000 / c[2]) + "%";
    inner.style.height = (10000 / c[3]) + "%";
    inner.style.left = (-100 * c[0] / c[2]) + "%";
    inner.style.top = (-100 * c[1] / c[3]) + "%";
  }

  /* Kies de indeling waarbij de tekening het grootst wordt en het tekenvlak zo goed mogelijk vult.
     De verhoudingen blijven altijd gelijk. Tikken opent het volledige blad. */
  function tekenPlan(m, aw, ah) {
    var base = m.w / m.h;
    var ratio = function (c) { return base * c[2] / c[3]; };
    var fit = function (c, w, h) {
      var r = ratio(c), fw = w, fh = w / r;
      if (fh > h) { fh = h; fw = h * r; }
      return { c: c, w: Math.max(1, fw), h: Math.max(1, fh), schaal: fw / (c[2] / 100) };
    };
    var full = [0, 0, 100, 100];
    var candidates = [];
    var gap = 8;
    var hasNotes = !!(m.notities && m.notities.length);
    var mainCrops = [];
    if (m.uitsnede) mainCrops.push(m.uitsnede);
    mainCrops.push(m.kader || full);

    mainCrops.forEach(function (c, ci) {
      var f = fit(c, aw, ah);
      candidates.push({ type: "enkel", main: f, score: f.schaal * (ci === mainCrops.length - 1 ? .98 : 1) });

      if (hasNotes && ah >= 300) {
        // tekening boven, werkinformatie eronder
        var nh = ah < 480 ? 52 : (ah > 700 ? 100 : 78);
        if (ah - f.h > nh * .8 || f.h < ah * .88) {
          var f2 = fit(c, aw, ah - nh - gap);
          var used = f2.w * f2.h;
          // alleen gebruiken wanneer de tekening niet of nauwelijks kleiner wordt
          var gain = (aw * ah > 0) ? 1 : 1;
          candidates.push({ type: "onder", main: f2, extraH: Math.min(Math.max(nh, Math.min(ah - f2.h - gap, nh * 1.35)), ah - f2.h - gap),
            score: f2.schaal * (f.h / ah < .83 ? 1.025 : .94) });
        }
      }
      if (hasNotes && aw - f.w > 175) {
        // laag en breed tekenvlak: werkinformatie rechts
        candidates.push({ type: "rechts", main: f, extraW: aw - f.w - gap,
          score: f.schaal * 1.025 });
      }
    });

    if (m.delen && m.delen.length === 2 && ah >= 380) {
      var c1 = m.delen[0], c2 = m.delen[1];
      // hoofdtekening boven, tabel en werkinformatie naast elkaar eronder
      var r1 = ratio(c1), r2 = ratio(c2);
      // probeer verschillende verdelingen
      for (var k = 0; k <= 10; k++) {
        var frac = .55 + k * .04;
        if (frac > .95) break;
        var topH = (ah - gap) * frac;
        var botH = ah - gap - topH;
        var f1 = fit(c1, aw, topH);
        // gebruik alleen de werkelijk benodigde hoogte boven; geef de rest aan onder
        var rest = ah - f1.h - gap;
        var subW = hasNotes ? aw * .48 : aw;
        var f2 = fit(c2, subW, rest);
        // tabel niet extreem groter maken dan de hoofdtekening
        if (f2.schaal > f1.schaal * 1.25) {
          var lim = f1.schaal * 1.25 / f2.schaal;
          f2 = { c: c2, w: f2.w * lim, h: f2.h * lim, schaal: f2.schaal * lim };
        }
        if (f2.w < 100 || f2.h < 35) continue;
        // de tabel moet redelijk leesbaar blijven
        var minScale = fit(m.kader || full, aw, ah).schaal;
        if (f2.schaal < minScale * .72) continue;
        candidates.push({ type: "gesplitst", main: f1, sub: f2, extraH: Math.max(f2.h, Math.min(rest, 110)),
          score: f1.schaal * .99 });
      }
    }
    candidates.sort(function (x, y) { return y.score - x.score; });
    var gekozen=candidates[0];

    /* Blijft er op een hoog tekenvlak ruimte over, gebruik die dan voor de
       werkinformatie of voor een tweede, vergrote uitsnede van hetzelfde blad. */
    if (gekozen.type !== "rechts" && gekozen.type !== "gesplitst" && ah > aw * .62) {
      var restH=ah-gekozen.main.h-gap;
      if (restH>85 && hasNotes) {
        gekozen=Object.assign({},gekozen,{type:"onder",extraH:restH});
      }
    } else if (gekozen.type === "gesplitst" && ah > aw*.62) {
      var restG=ah-gekozen.main.h-gap;
      gekozen=Object.assign({},gekozen,{extraH:Math.max(gekozen.sub.h,restG)});
      // geef een te kleine tabel de vrijgekomen ruimte
      if (m.delen && m.delen.length===2) {
        var sub2=fit(m.delen[1],aw*(hasNotes?.52:1),restG);
        var lim2=gekozen.main.schaal*1.6/sub2.schaal;
        if(lim2<1)sub2={c:sub2.c,w:sub2.w*lim2,h:sub2.h*lim2,schaal:sub2.schaal*lim2};
        if(sub2.schaal>gekozen.sub.schaal)gekozen.sub=sub2;
      }
    }
    return gekozen;
  }

  function pasBladknoppen() {
    var sw = document.querySelector("#drawPane .blad-sw");
    if (!sw) return;
    sw.classList.remove("kort", "zeer-kort");
    sw.style.flexWrap = "nowrap";
    if (sw.scrollWidth > sw.clientWidth + 1) sw.classList.add("kort");
    if (sw.scrollWidth > sw.clientWidth + 1) sw.classList.add("zeer-kort");
    sw.style.flexWrap = "wrap";
  }

  function pasNotities(notes) {
    if (!notes || notes.hidden || notes.parentElement.hidden) return;
    var p = notes.querySelector("p");
    if (!p) return;
    notes.style.fontSize = "";
    p.style.cssText = "";
    var past = function () {
      var nr = notes.getBoundingClientRect();
      if (notes.scrollHeight > notes.clientHeight + 1 || p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1) return false;
      return Array.prototype.every.call(p.children, function (ch) {
        var r = ch.getBoundingClientRect();
        return r.bottom <= nr.bottom - 2 && r.top >= nr.top && r.right <= nr.right + 1;
      });
    };
    var horiz = !notes.parentElement.parentElement.classList.contains("indeling-rechts");
    var sizes = [parseFloat(getComputedStyle(notes).fontSize), 14, 13, 12, 11.5, 11];
    var base = sizes[0];
    sizes = sizes.filter(function (v, i) { return i === 0 || v < base; });
    if (past() && !horiz) return;
    var w = notes.clientWidth;
    var cols = [1];
    if (horiz) {
      var voorkeur = w >= 1050 ? 3 : w >= 430 ? 2 : 1;
      cols = [voorkeur, 3, 4, 2, 1].filter(function (n, i, ar) { return ar.indexOf(n) === i; });
      cols = cols.filter(function (n) { return n === 1 || w / n >= 150; });
    }
    function zet(n, size) {
      notes.style.fontSize = size + "px";
      notes.style.lineHeight = "1.25";
      p.style.display = "grid";
      p.style.gridTemplateColumns = "repeat(" + n + ", minmax(0,1fr))";
      p.style.gap = notes.clientHeight > 180 && horiz ? "10px 24px" : "2px 14px";
      p.style.gridAutoRows = "max-content";
      p.style.flex = "none";
      p.style.flexDirection = "";
    }
    // eerst de voorkeursindeling op een goed leesbare grootte
    for (var ci = 0; ci < 1; ci++) {
      for (var sj = 0; sj < sizes.length; sj++) {
        if (sizes[sj] < Math.min(base, 12)) break;
        zet(cols[ci], sizes[sj]);
        if (past()) return;
      }
    }
    for (var si = 0; si < sizes.length; si++) {
      for (var cj = 0; cj < cols.length; cj++) {
        zet(cols[cj], sizes[si]);
        if (past()) return;
      }
    }
  }

  function fitSpeciaal(stage, m, grid) {
    var gap = 8;
    var main = stage.querySelector(".sheet-main");
    var box = $("sheetBox");
    var zetMain = function (c, f) {
      main.style.width = Math.floor(f.w) + "px";
      main.style.height = Math.floor(f.h) + "px";
      zetUitsnede(box, m, c, f.w, f.h);
    };

    /* W-01: hoofdtekening links, inklapbare strook rechts met kenmerken en werkinformatie. */
    if (stage.classList.contains("indeling-strip")) {
      var aw = stage.clientWidth, ah = stage.clientHeight;
      var strip = stage.querySelector(".sheet-strip");
      var notes = stage.querySelector(".sheet-notes");
      var breedte = function (w) {
        if (stripDicht) return 34;
        if (window.innerHeight <= 680) return Math.round(Math.max(175, Math.min(220, w * .23)));
        return Math.round(Math.max(190, Math.min(window.innerWidth >= 1800 ? 390 : 310, w * .29)));
      };
      if (grid && window.innerWidth > 700 && window.innerWidth / window.innerHeight < 1.5 && !(state.step === 12 && window.innerHeight >= 950)) {
        var dp = $("drawPane"), sp = $("sidePane");
        var dw = dp.getBoundingClientRect().width, swd = sp.getBoundingClientRect().width;
        var minSide = state.step === 3 ? Math.max(410, window.innerWidth * .34) : (state.step === 12 ? Math.max(360, window.innerWidth * .30) : Math.max(285, window.innerWidth * .28));
        var maxExtra = Math.max(0, swd - minSide);
        var best = pasMaat(m, m.hoofd, aw - breedte(aw) - gap, ah).schaal, bestExtra = 0;
        for (var j = 1; j <= 6; j++) {
          var ex = maxExtra * j / 6;
          var sc = pasMaat(m, m.hoofd, aw + ex - breedte(aw + ex) - gap, ah).schaal;
          if (sc > best * 1.015) { best = sc; bestExtra = ex; }
        }
        if (bestExtra) {
          grid.style.gridTemplateColumns = "minmax(0, " + Math.floor(dw + bestExtra) + "px) minmax(0, 1fr)";
          aw = stage.clientWidth; ah = stage.clientHeight;
        }
      }
      var b = breedte(aw);
      strip.style.width = b + "px";
      strip.style.height = Math.floor(ah) + "px";
      var f = pasMaat(m, m.hoofd, aw - b - gap, ah);
      zetMain(m.hoofd, f);
      stage.classList.remove("strip-onder");
      strip.style.marginTop = "";
      // Hoge schermen: strook onder de tekening als de tekening daardoor groter wordt.
      if (!stripDicht && window.innerHeight > 680) {
        var bandH = Math.max(250, Math.min(310, ah * .40)) - 8;
        var fo = pasMaat(m, m.hoofd, aw, ah - bandH - gap);
        if (fo.schaal > f.schaal * 1.04) {
          stage.classList.add("strip-onder");
          strip.style.width = Math.floor(aw) + "px";
          strip.style.height = Math.floor(bandH) + "px";
          strip.style.marginTop = gap + "px";
          zetMain(m.hoofd, fo);
          main.style.marginLeft = Math.floor((aw - fo.w) / 2) + "px";
          main.style.marginRight = "auto";
        } else {
          main.style.marginLeft = "";
          main.style.marginRight = "";
        }
      }
      if (stripDicht) return;
      var sub = stage.querySelector(".sheet-sub");
      var pb = notes.querySelector("p");
      var knop = notes.querySelector(".strip-knop");
      var tv = window.innerWidth >= 1800;
      var onder = stage.classList.contains("strip-onder");
      var ruimteH = onder ? Math.max(80, strip.clientHeight - (knop ? knop.offsetHeight : 0) - 16) : ah;
      var innerW = onder ? Math.min(notes.clientWidth * .34, 340) : notes.clientWidth - 18;
      var tf = pasMaat(m, m.tabel, innerW - 2, onder ? ruimteH : ah * .52);
      sub.hidden = window.innerHeight <= 680;
      // Laag scherm: de strook toont alleen de werkinformatie; de kenmerk tabel blijft zichtbaar op de tekening.

      sub.style.width = Math.floor(tf.w) + "px";
      sub.style.height = Math.floor(tf.h) + "px";
      zetUitsnede(sub.querySelector(".sheet-box"), m, m.tabel, tf.w, tf.h);
      notes.style.height = "";
      var sizes = tv ? [17, 16, 15, 14, 13, 12] : [14, 13.5, 13, 12.5, 12, 11.5, 11];
      for (var i = 0; i < sizes.length; i++) {
        notes.style.fontSize = sizes[i] + "px";
        notes.style.lineHeight = "1.25";
        pb.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr);gap:5px;flex:none;";
        var inhoud = stage.querySelector(".strip-inhoud");
        var nodig = knop.offsetHeight + inhoud.scrollHeight + 22;
        if (nodig <= (onder ? strip.clientHeight : ah)) break;
      }
      // Als de notities toch niet passen, verklein de kenmerk tabel.
      var inhoud2 = stage.querySelector(".strip-inhoud");
      var over = knop.offsetHeight + inhoud2.scrollHeight + 22 - (onder ? strip.clientHeight : ah);
      if (over > 0 && tf.h > over + 40) {
        var tf2 = pasMaat(m, m.tabel, tf.w, tf.h - over - 2);
        sub.style.width = Math.floor(tf2.w) + "px";
        sub.style.height = Math.floor(tf2.h) + "px";
        zetUitsnede(sub.querySelector(".sheet-box"), m, m.tabel, tf2.w, tf2.h);
      }
      return;
    }

    /* W-02 op kleine schermen: palentabel in twee vergrote helften naast elkaar. */
    var c1 = m.delen[0], kop = m.tabelKop, d1 = m.tabelDelen[0], d2 = m.tabelDelen[1];
    var aw2 = stage.clientWidth, ah2 = stage.clientHeight;
    var laag = window.innerHeight <= 680;
    var strook = stage.querySelector(".palen-strook");
    var tabellen = stage.querySelector(".palen-tabellen");
    var extra = stage.querySelector(".sheet-extra");
    var notes2 = stage.querySelector(".sheet-notes");

    if (grid && !laag && state.step !== 12) {
      var dp2 = $("drawPane"), sp2 = $("sidePane");
      var dw2 = dp2.getBoundingClientRect().width, sw2 = sp2.getBoundingClientRect().width;
      var min2 = state.step === 3 ? Math.max(410, window.innerWidth * .40) : Math.max(290, window.innerWidth > 1100 ? window.innerWidth * .32 : 290);
      if (sw2 > min2) {
        grid.style.gridTemplateColumns = "minmax(0, " + Math.floor(dw2 + sw2 - min2) + "px) minmax(0, 1fr)";
        aw2 = stage.clientWidth; ah2 = stage.clientHeight;
      }
    }
    var basis = m.w / m.h;
    var tabelVerhouding = basis * d1[2] / (kop[3] + Math.max(d1[3], d2[3]));
    if (laag) {
      // Breed, laag scherm: links de tekening, rechts beide tabelhelften boven elkaar.
      strook.className = "palen-strook palen-rechts";
      stage.classList.add("palen-laag");
      notes2.parentElement.hidden = true;
      var rechtW = Math.min(aw2 * .43, ah2 / 2 * tabelVerhouding);
      // twee halve tabellen onder elkaar is ruim genoeg; kies de grootste bruikbare maat
      var tw = Math.max(1, (ah2 - gap) / 2 * tabelVerhouding);
      tw = Math.min(tw, aw2 * .45);
      var th = tw / tabelVerhouding;
      var fm = pasMaat(m, c1, aw2 - tw - gap, ah2);
      zetMain(c1, fm);
      strook.style.cssText = "width:" + Math.floor(tw) + "px;height:" + Math.floor(ah2) + "px";
      tabellen.style.cssText = "flex-direction:column;width:" + Math.floor(tw) + "px;height:" + Math.floor(ah2) + "px";
      zetHalveTabellen(tw);
    } else {
      strook.className = "palen-strook palen-absolute";
      stage.classList.add("palen-absolute");
      extra.hidden = false;
      // Onder: de twee vergrote tabelhelften. Boven: tekening en rechts daarvan de werkinformatie.
      var noteW = Math.max(165, Math.min(window.innerWidth >= 1800 ? 380 : (window.innerWidth > 1100 ? 290 : 220), aw2 * .25));
      var mainRatio = basis * c1[2] / c1[3];
      var beste = null;
      for (var q = 0; q <= 30; q++) {
        var hTab = ah2 * (.28 + q * .005);
        var wTab = Math.min((aw2 - gap - 4) / 2, hTab * tabelVerhouding);
        hTab = wTab / tabelVerhouding;
        var topH = ah2 - hTab - gap - 3;
        var ft = pasMaat(m, c1, aw2 - noteW - gap, topH);
        // beide onderdelen moeten goed leesbaar zijn
        var scTab = wTab / d1[2], scMain = ft.w / c1[2];
        var score = Math.min(scTab / scMain, 1.35) * .6 + scMain / 10 + Math.min(scTab, 12) / 10;
        // geef voorkeur aan een grote tabel zolang de tekening niet te klein wordt
        score = -Math.pow(Math.log((scTab / 1.45) / scMain), 2);
        if (!beste || score > beste.score) beste = { score: score, w: wTab, h: hTab };
      }
      var tabelW = Math.floor(beste.w), tabelH = tabelW / tabelVerhouding;
      var bovenH = Math.floor(ah2 - tabelH - gap - 3);
      var f1 = pasMaat(m, c1, aw2 - noteW - gap, bovenH);
      zetMain(c1, f1);
      main.style.position = "absolute";
      main.style.left = Math.floor((aw2 - noteW - gap - f1.w) / 2) + "px";
      main.style.top = Math.floor((bovenH - f1.h) / 2) + "px";
      extra.parentElement.removeChild(extra);
      stage.appendChild(extra);
      extra.style.cssText = "position:absolute;right:0;top:0;width:" + Math.floor(noteW) + "px;height:" + bovenH + "px";
      strook.style.cssText = "position:absolute;left:0;bottom:0;width:" + Math.floor(aw2) + "px;height:" + Math.floor(tabelH + 2) + "px";
      tabellen.style.cssText = "width:" + Math.floor(aw2) + "px;height:" + Math.floor(tabelH + 2) + "px";
      zetHalveTabellen(tabelW);
      // Werkplaatsinformatie onder naast de palentabellen als de tekening daardoor groter wordt.
      if (window.innerWidth >= 1280 && window.innerHeight > 680) {
        var noteB = Math.max(170, Math.min(300, aw2 * .26));
        var tabW2 = Math.floor((aw2 - noteB - gap - 4) / 2);
        var tabH2 = tabW2 / tabelVerhouding;
        var boven2 = Math.floor(ah2 - tabH2 - gap - 3);
        var f2 = pasMaat(m, c1, aw2, boven2);
        if (f2.schaal > f1.schaal * 1.03 && tabW2 > 200) {
          zetMain(c1, f2);
          main.style.left = Math.floor((aw2 - f2.w) / 2) + "px";
          main.style.top = Math.floor((boven2 - f2.h) / 2) + "px";
          extra.style.cssText = "position:absolute;right:0;bottom:0;width:" + Math.floor(noteB) + "px;height:" + Math.floor(tabH2 + 2) + "px";
          var strookW = Math.floor(aw2 - noteB - gap);
          strook.style.cssText = "position:absolute;left:0;bottom:0;width:" + strookW + "px;height:" + Math.floor(tabH2 + 2) + "px";
          tabellen.style.cssText = "width:" + strookW + "px;height:" + Math.floor(tabH2 + 2) + "px";
          zetHalveTabellen(tabW2);
          bovenH = boven2;
        }
      }
      notes2.classList.remove("ruim");
      var pp = notes2.querySelector("p");
      for (var ns of [window.innerWidth >= 1800 ? 17 : 15, 14, 13, 12.5, 12, 11.5, 11]) {
        notes2.style.fontSize = ns + "px";
        notes2.style.lineHeight = "1.25";
        pp.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr);gap:4px;flex:none;";
        if (notes2.scrollHeight <= notes2.clientHeight + 1 && pp.getBoundingClientRect().bottom <= notes2.getBoundingClientRect().bottom - 2) break;
      }
      // Past de tekst nog niet: minder ruimte om de tekst, zodat niets wordt afgekapt.
      if (notes2.scrollHeight > notes2.clientHeight + 1 || pp.getBoundingClientRect().bottom > notes2.getBoundingClientRect().bottom - 2) {
        notes2.style.padding = "3px 6px";
        notes2.style.gap = "1px";
        pp.style.gap = "2px";
      } else {
        notes2.style.padding = "";
        notes2.style.gap = "";
      }
    }

    function zetHalveTabellen(w) {
      stage.querySelectorAll(".palen-helft").forEach(function (el, i) {
        var d = m.tabelDelen[i];
        var hk = w / (basis * kop[2] / kop[3]);
        var hd = w / (basis * d[2] / d[3]);
        var ek = el.querySelector(".palen-kop"), ed = el.querySelector(".palen-rijen");
        el.style.width = Math.floor(w) + "px";
        el.style.height = Math.floor(hk + hd) + "px";
        ek.style.height = Math.floor(hk) + "px";
        ed.style.height = Math.floor(hd) + "px";
        zetUitsnede(ek.querySelector(".sheet-box"), m, kop, w, hk);
        zetUitsnede(ed.querySelector(".sheet-box"), m, d, w, hd);
        ek.querySelector(".sheet-box").style.height = Math.floor(hk) + "px";
      });
    }
  }

  function fitSheet() {
    pasBladknoppen();
    var stage = $("drawPane").querySelector(".sheet-stage");
    var box = $("sheetBox");
    if (!stage || !box) return;
    var m = bladMeta(huidigBlad());
    var grid = $("stage");
    if (grid) grid.style.gridTemplateColumns = "";

    var aw = stage.clientWidth, ah = stage.clientHeight;
    if (!aw || !ah) return;

    /* Op relatief hoge schermen krijgt de tekening meer breedte,
       zolang het zijpaneel breed genoeg blijft voor de onderdelenlijst. */
    if ((m.code === "W-01" && stage.classList.contains("indeling-strip")) || (m.code === "W-02" && stage.classList.contains("indeling-palen"))) {
      fitSpeciaal(stage, m, grid);
      return;
    }
    var opleverOnder = state.step === 12 && window.innerWidth > 700 && window.innerHeight >= 950 && window.innerWidth / window.innerHeight < 1.5;
    if (grid && !opleverOnder && window.innerWidth > 700 && window.innerWidth / window.innerHeight < 1.5) {
      var dp = $("drawPane"), sp = $("sidePane");
      var dw = dp.getBoundingClientRect().width, swd = sp.getBoundingClientRect().width;
      var minSide = state.step === 3 ? Math.max(410, window.innerWidth * .34) : Math.max(310, window.innerWidth * .28);
      var best = tekenPlan(m, aw, ah), bestExtra = 0;
      var maxExtra = Math.max(0, swd - minSide);
      for (var j = 1; j <= 6; j++) {
        var ex = maxExtra * j / 6;
        var planJ = tekenPlan(m, aw + ex, ah);
        if (planJ.score > best.score * 1.015) { best = planJ; bestExtra = ex; }
      }
      if (bestExtra > 0) {
        grid.style.gridTemplateColumns = "minmax(0, " + Math.floor(dw + bestExtra) + "px) minmax(0, 1fr)";
        aw = stage.clientWidth; ah = stage.clientHeight;
      }
    }

    var plan = tekenPlan(m, aw, ah);
    if (opleverOnder && m.uitsnede) {
      var oc = m.uitsnede, oratio = (m.w / m.h) * oc[2] / oc[3];
      var ow = aw, oh = aw / oratio;
      if (oh > ah) { oh = ah; ow = ah * oratio; }
      plan = { type: "enkel", main: { c: oc, w: ow, h: oh, schaal: ow / (oc[2] / 100) }, score: 0 };
    }
    var main = stage.querySelector(".sheet-main");
    var extra = stage.querySelector(".sheet-extra");
    var sub = stage.querySelector(".sheet-sub");
    var notes = stage.querySelector(".sheet-notes");
    stage.className = "sheet-stage indeling-" + plan.type;
    zetUitsnede(box, m, plan.main.c, plan.main.w, plan.main.h);
    main.style.width = Math.floor(plan.main.w) + "px";
    main.style.height = Math.floor(plan.main.h) + "px";

    if (plan.type !== "enkel") {
      extra.hidden = false;
      if (plan.type === "rechts") {
        extra.style.width = Math.floor(Math.min(plan.extraW, 360)) + "px";
        extra.style.height = Math.floor(plan.main.h) + "px";
      } else {
        // align with the main drawing, but allow full width if needed for the table
        extra.style.width = Math.floor(plan.type === "gesplitst" ? aw : Math.max(plan.main.w, Math.min(aw, plan.main.w))) + "px";
        extra.style.height = Math.floor(plan.extraH) + "px";
      }
      if (plan.type === "gesplitst") {
        sub.hidden = false;
        sub.style.width = Math.floor(plan.sub.w) + "px";
        sub.style.height = Math.floor(plan.sub.h) + "px";
        zetUitsnede(sub.querySelector(".sheet-box"), m, plan.sub.c, plan.sub.w, plan.sub.h);
        extra.style.height = Math.floor(Math.max(plan.extraH, plan.sub.h)) + "px";
      } else {
        sub.hidden = true;
      }
      notes.hidden = !(m.notities && m.notities.length); notes.classList.toggle("ruim", plan.type === "onder" && plan.extraH > 145);
      pasNotities(notes);
      if (!notes.hidden && plan.type !== "rechts") {
        for (var ni = 0; ni < 12; ni++) {
          var np = notes.querySelector("p");
          var nbox = notes.getBoundingClientRect();
          var slecht = notes.scrollHeight > notes.clientHeight + 1 || np.scrollHeight > np.clientHeight + 1 || Array.prototype.some.call(np.children, function (ch) {
            return ch.getBoundingClientRect().bottom > nbox.bottom - 2;
          });
          if (!slecht) break;
          var mh = parseFloat(main.style.height), mw = parseFloat(main.style.width);
          if (mh < 120) break;
          var nh2 = mh - 12, factor = nh2 / mh;
          main.style.height = Math.floor(nh2) + "px";
          main.style.width = Math.floor(mw * factor) + "px";
          zetUitsnede(box, m, plan.main.c, mw * factor, nh2);
          var eh = parseFloat(extra.style.height) + 12;
          extra.style.height = Math.floor(eh) + "px";
          if (plan.type !== "gesplitst") extra.style.width = Math.floor(Math.max(parseFloat(extra.style.width), mw * factor)) + "px";
          notes.classList.remove("ruim");
          pasNotities(notes);
        }
      }
    }
  }

  /* ---------------- voortgang ---------------- */
  function renderProgress() {
    var cur = state.step;
    var h = "";
    FASES.forEach(function (f, fi) {
      var steps = STEPS.filter(function (s) { return s.fase === f.n; });
      var allDone = steps.every(function (s) { return isDone(s.n); });
      var active = stepDef().fase === f.n;
      h += '<div class="fase-grp" style="flex:' + steps.length + '"><div class="fase-lbl' + (active ? " on" : "") + (allDone ? " done" : "") + '"><span class="fl-lang">' + f.n + ". " + esc(f.kort.replace(/^\d+\.\s*/, "").toUpperCase()) + '</span><span class="fl-kort">' + esc(f.kort.toUpperCase()) + "</span>" + (allDone ? " ✓" : "") + "</div><div class=\"dots\">";
      steps.forEach(function (s) {
        var cls = s.n === cur ? "cur" : (isDone(s.n) ? "done" : "");
        h += '<button type="button" class="dot ' + cls + '" data-goto="' + s.n + '" aria-label="Stap ' + s.n + ": " + esc(s.titel) + '"' + (s.n === cur ? ' aria-current="step"' : "") + '>' +
          '<span class="c">' + (isDone(s.n) && s.n !== cur ? "✓" : s.n) + '</span><small>' + esc(s.kort).replace("Verborgen elektra", "Verborgen<br>elektra") + "</small></button>";
      });
      h += "</div></div>";
      if (fi < FASES.length - 1) h += '<div class="fase-sep" aria-hidden="true"></div>';
    });
    $("progress").innerHTML = h;
  }

  /* ---------------- rechterpaneel ---------------- */
  function pagerHtml(key, page, pages) {
    if (pages <= 1) return "";
    return '<div class="pager"><button type="button" class="pg" data-pg="' + key + '" data-dir="-1"' + (page <= 0 ? " disabled" : "") + ' aria-label="Vorige pagina">‹</button>' +
      '<span class="pg-txt">' + (page + 1) + "/" + pages + '</span><button type="button" class="pg" data-pg="' + key + '" data-dir="1"' + (page >= pages - 1 ? " disabled" : "") + ' aria-label="Volgende pagina">›</button></div>';
  }

  function itemHtml(it, n) {
    if (it.kop) return '<div class="lijst-kop">' + esc(it.label) + "</div>";
    var selR = state.sel;
    var sel = it.row !== undefined && selR === it.row;
    var dat = "";
    if (it.datum) {
      var d = state.dat[K(it.key)] || "";
      dat = '<input type="date" class="lev-datum" data-dat="' + it.key + '" value="' + esc(d) + '" aria-label="' + (n === 2 ? "Leverdatum " : "Besteldatum ") + esc(it.label) + '">';
    }
    return '<div class="item plat' + (sel ? " sel" : "") + '">' +
      '<button type="button" class="item-txt"' + (it.row !== undefined ? ' data-sel="' + it.row + '"' : "") + '>' +
        '<span class="item-l1">' + (it.qty ? '<b class="qty">' + esc(it.qty) + "</b> " : "") + esc(it.label) + "</span>" +
        (it.pid ? '<span class="item-l2"><span class="pid" title="' + esc(it.pid) + '">' + esc(idBereik(it.pid)) + "</span> · " + esc(it.maat) + "</span>" : "") +
        (it.sub ? '<span class="item-l2">' + esc(it.sub) + "</span>" : "") +
      "</button>" + status + dat + "</div>";
  }

  function verplichtHtml(st) {
    if (!st.let) return "";
    return '<div class="letop"><b>Let op</b><span>' + esc(st.let) + "</span></div>";
  }

  function meldingHtml(n) {
    if (n === 4 && WT.onderdelenregister) return '<div class="melding">Achterwand (W-03) en linkerwand (W-06): spouw open laten voor de elektra (stap 6).</div>';
    if (n === 4) return '<div class="melding">Spouw van de HSB-wand open laten voor de elektra (stap 6). Nog geen Douglas-bekleding aanbrengen.</div>';
    if (n === 5) return '<div class="melding">Plafond open laten voor de elektra in de dakspouw (stap 6). Daktrim al aanbrengen.</div>';
    if (n === 6) return '<div class="melding">Kabels en AK1-lasdozen in de open wand- en dakspouw leggen, vóór plafond en bekleding.</div>';
    if (n === 10) return '<div class="melding">Alleen de fundering wordt bij de klant gemaakt; de overkapping komt gemonteerd uit de hal.</div>';
    if (n === 2) return '<div class="melding">Controleer elke levering bij binnenkomst in de hal op aantal en beschadiging.</div>';
    return "";
  }

  /* Stap 1/2: geen dubbele inkooplijst in het zijpaneel; alleen per leverancier de bestel-/leverdatum en de open punten. */
  function inkoopZijpaneel(n) {
    var rs = rows();
    var titel = n === 1 ? "Bestellen" : "Binnenkomst";
    var h = '<div class="side-head"><h2>' + titel + '</h2><button type="button" class="qr-knop" data-videoqr="1" aria-label="QR-code video-instructie van deze stap">QR video-instructie</button></div>';
    h += meldingHtml(n);
    h += '<div class="lijst lev-datums" id="lijst">';
    LEV.forEach(function (l) {
      var idx = [];
      rs.forEach(function (r, i) { if (levVan(r) === l.id) idx.push(i); });
      var stuks = idx.reduce(function (a, i) { return a + (Number(rs[i][5]) || 0); }, 0);
      var key = (n === 1 ? "best-" : "gel-") + l.id;
      var d = state.dat[K(key)] || "";
      h += '<div class="lijst-item"><div class="item plat lev-rij"><span class="item-txt"><span class="item-l1">' + esc(l.naam) + '</span><span class="item-l2">' + (perLeverancier() ? '' : esc(l.wie)) + (perLeverancier() ? '' : ' · ') + idx.length + " regels · " + stuks + " stuks</span></span>" +
        '<input type="date" class="lev-datum" data-dat="' + key + '" value="' + esc(d) + '" aria-label="' + (n === 2 ? 'Leverdatum ' : 'Besteldatum ') + esc(l.naam) + '"></div></div>';
    });
    h += "</div>";
    h += '<div class="letop"><b>Open punt Niels</b><span>Deponti-rails en -geleiders: op maat geleverd in het schuifpuipakket? Werkafspraak: ja, daarom staan ze bij Besteld/Geleverd en niet bij Zagen.</span></div>';
    return h;
  }

  function lijstPaneel(n) {
    var st = stepDef(n);
    var items = stapItems(n);
    var titel = n === 1 ? "Bestellen" : n === 2 ? "Binnenkomst" : n === 10 ? "Fundering" : n === 11 ? "Plaatsen" : "Deze stap";
    var h = '<div class="side-head"><h2>' + titel + '</h2><button type="button" class="qr-knop" data-videoqr="1" aria-label="QR-code video-instructie van deze stap">QR video-instructie</button>' + '<span class="pg-slot" data-pgslot="lijst"></span></div>';
    h += meldingHtml(n);
    h += '<div class="lijst" id="lijst" data-n="' + items.length + '">';
    items.forEach(function (it, i) { h += '<div class="lijst-item" data-i="' + i + '">' + itemHtml(it, n) + "</div>"; });
    h += "</div>";
    h += verplichtHtml(st);
    return h;
  }

  /* Doorsnede-miniatuur op schaal: zwarte omtrek, witte vulling, uit D × B van dezelfde zaaglijstregel. */
  function miniSvg(r) {
    var g = r[0], o = String(r[1]);
    var d = Number(r[2]) || 1, b = Number(r[3]) || 1;
    var w = Math.max(d, b), h = Math.min(d, b);
    var s = Math.min(50 / w, 34 / h);
    var pw = Math.max(3, w * s), ph = Math.max(3, h * s);
    var cx = 29, cy = 27;
    var x = cx - pw / 2, y = cy - ph / 2;
    var inner = "";
    var vorm = '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + pw.toFixed(1) + '" height="' + ph.toFixed(1) + '" fill="#fff" stroke="#111" stroke-width="1.4"/>';
    var t = Math.max(1.5, Math.min(pw, ph) * 0.14);
    if (/aluminium koker/i.test(o)) {
      inner = '<rect x="' + (x + t).toFixed(1) + '" y="' + (y + t).toFixed(1) + '" width="' + Math.max(1, pw - 2 * t).toFixed(1) + '" height="' + Math.max(1, ph - 2 * t).toFixed(1) + '" fill="#fff" stroke="#111" stroke-width="1"/>';
    } else if (/^HWA/.test(g) && /buis/i.test(o)) {
      vorm = '<circle cx="' + cx + '" cy="' + cy + '" r="' + (pw / 2).toFixed(1) + '" fill="#fff" stroke="#111" stroke-width="1.4"/>';
      inner = '<circle cx="' + cx + '" cy="' + cy + '" r="' + Math.max(1, pw / 2 - t).toFixed(1) + '" fill="#fff" stroke="#111" stroke-width="1"/>';
    } else if (g === "Zetwerk" || g === "Schuifpuien") {
      /* gezette profielen: dunne wand als dubbele lijn (schematisch, buitenmaat in verhouding) */
      inner = '<rect x="' + (x + t).toFixed(1) + '" y="' + (y + t).toFixed(1) + '" width="' + Math.max(0.8, pw - 2 * t).toFixed(1) + '" height="' + Math.max(0.8, ph - 2 * t).toFixed(1) + '" fill="#fff" stroke="#111" stroke-width="0.8"/>';
    } else if (g === "Bekleding") {
      inner = '<path d="M' + (x + pw * 0.5).toFixed(1) + " " + y.toFixed(1) + " L" + (x + pw * 0.5).toFixed(1) + " " + (y + ph).toFixed(1) + '" stroke="#111" stroke-width="0.8"/>';
    }
    var lab = mm(Math.min(d, b)) + "×" + mm(Math.max(d, b));
    return '<svg class="mini" viewBox="0 0 58 54" width="58" height="54" role="img" aria-label="Doorsnede ' + esc(lab) + ' mm"><title>Doorsnede ' + esc(lab) + ' mm</title>' + vorm + inner + "</svg>";
  }
  function partIdsVan(gp) {
    var rs = rows();
    return gp.ids.map(function (j) { return String(partOf(rs[j]) || rs[j][1]); }).join(", ");
  }
  function zaagCatsActief() {
    var alle = zaagGroepen();
    return ZAAGCATS.filter(function (c) { return alle.some(function (gp) { return gp.cat === c.id; }); });
  }
  function zaagPaneel() {
    var rs = rows();
    var cats = zaagCatsActief();
    if (!cats.length) return '<div class="side-head"><h2>Zaaglijst</h2></div>';
    if (!cats.some(function (c) { return c.id === state.zcat; })) { state.zcat = cats[0].id; state.zpos = 0; }
    var lijst = zaagLijst();
    var pos = Math.min(state.zpos, Math.max(0, lijst.length - 1));
    state.zpos = pos;
    var ci = cats.map(function (c) { return c.id; }).indexOf(state.zcat);
    var tabs = '<div class="ztabs" role="tablist" aria-label="Categorie van de zaaglijst">' + cats.map(function (c, k) {
      var n = zaagGroepen().filter(function (gp) { return gp.cat === c.id; }).length;
      return '<button type="button" role="tab" class="ztab' + (c.id === state.zcat ? " on" : "") + '" data-zcat="' + c.id + '" aria-selected="' + (c.id === state.zcat) + '"><span class="zn">' + (k + 1) + "</span>" + esc(c.kort) + ' <small>' + n + "</small></button>";
    }).join("") + "</div>";
    var rowsH = lijst.map(function (gp, k) {
      var r = rs[gp.ids[0]];
      var samen = gp.ids.length > 1 ? ' <span class="zr-samen">samengevoegd</span>' : "";
      if (isRev8c() && window.WT_DATA && window.WT_DATA.parts && gp.ids.some(function (i) {
        return pidLijst(rs[i]).some(function (pid) { var x = window.WT_DATA.parts[pid]; return x && /^VOORLOPIG/.test(x.status || ""); });
      })) samen += ' <b class="zr-voorlopig">VOORLOPIG – NIET ZAGEN</b>';
      return '<button type="button" class="zrow' + (k === pos ? " sel" : "") + '" data-zsel="' + k + '" aria-pressed="' + (k === pos) + '">' +
        '<span class="zr-mini">' + miniSvg(r) + "</span>" +
        '<span class="zr-main"><span class="zr-naam">' + esc(profielLabel(r)) + samen + "</span>" +
        '<span class="zr-ids" title="' + esc(partIdsVan(gp)) + '">' + esc(idBereik(partIdsVan(gp))) + "</span>" +
        '<span class="zr-bew">D × B ' + esc(kopmaatVan(r)) + " mm · " + esc(r[10] || "") + " · blad " + esc(groepBladen(gp).join(", ")) + "</span></span>" +
        '<span class="zr-maat"><small>lengte</small><b>' + mm(r[4]) + "</b></span>" +
        '<span class="zr-aantal"><b>' + groepAantal(gp) + "×</b></span></button>";
    }).join("");
    var volgende = ci < cats.length - 1 ? cats[ci + 1].kort : "";
    var nav = '<div class="zfoot">' +
      '<button type="button" class="pg" data-zcatnav="-1"' + (ci <= 0 ? " disabled" : "") + '>‹ Vorige</button>' +
      '<span class="zfoot-txt">' + esc(cats[ci].naam) + " · " + lijst.length + " zaagregels · categorie " + (ci + 1) + " van " + cats.length + "</span>" +
      (volgende ? '<button type="button" class="pg znext" data-zcatnav="1">Volgende: ' + esc(volgende) + " ›</button>" : '<button type="button" class="pg znext" data-zcatnav="1" disabled>Laatste categorie</button>') +
      "</div>";
    return '<div class="side-head"><h2>Zaaglijst · alleen delen voor de zaag</h2><button type="button" class="qr-knop" data-videoqr="1">QR video-instructie</button></div>' +
      tabs + '<div class="ztabel" id="ztabel"><div class="zkop"><span></span><span>Onderdeel · labels (Part_IDs)</span><span>Lengte mm</span><span>Aantal</span></div><div class="zrows" id="zrows">' + rowsH + "</div></div>" + nav;
  }
  /* Past de rijen van de gekozen categorie niet, dan wordt de tabel in pagina's gedeeld (geen scroll). */
  function zaagPagineren() {
    var box = $("zrows");
    if (!box) return;
    var voorFoot = $("sidePane").querySelector(".zfoot-txt");
    if (voorFoot) {
      voorFoot.querySelectorAll(".zpager").forEach(function (el) { el.remove(); });
      voorFoot.insertAdjacentHTML("beforeend", ' <span class="zpager"><button type="button" class="pg">‹</button> 1/1 <button type="button" class="pg">›</button></span>');
    }
    var rijen = Array.prototype.slice.call(box.querySelectorAll(".zrow"));
    rijen.forEach(function (el) { el.hidden = false; });
    var pages = [], cur = [], used = 0;
    var avail = box.clientHeight - 12;
    rijen.forEach(function (el) {
      var hh = el.offsetHeight + 3;
      if (cur.length && used + hh > avail) { pages.push(cur); cur = []; used = 0; }
      cur.push(el); used += hh;
    });
    if (cur.length) pages.push(cur);
    var selIdx = rijen.findIndex(function (el) { return el.classList.contains("sel"); });
    var key = "z-" + state.zcat;
    var p = state.pages[key];
    if (p === undefined || p === null || state.zfollow) {
      p = 0;
      pages.forEach(function (pg, i) { if (pg.indexOf(rijen[selIdx]) >= 0) p = i; });
      state.zfollow = false;
    }
    p = Math.max(0, Math.min(p, pages.length - 1));
    state.pages[key] = p;
    rijen.forEach(function (el) { el.hidden = true; });
    (pages[p] || []).forEach(function (el) { el.hidden = false; });
    for (var zq = 0; zq < pages.length; zq++) {
      var zg = 0;
      rijen.forEach(function (el) { el.hidden = pages[zq].indexOf(el) < 0; });
      while (pages[zq].length > 1 && box.scrollHeight > box.clientHeight && zg++ < 20) {
        var zm = pages[zq].pop(); zm.hidden = true;
        if (zq + 1 < pages.length) pages[zq + 1].unshift(zm); else pages.push([zm]);
      }
    }
    p = Math.min(p, Math.max(0, pages.length - 1));
    state.pages[key] = p;
    rijen.forEach(function (el) { el.hidden = !(pages[p] || []).includes(el); });
    var foot = $("sidePane").querySelector(".zfoot-txt");
    if (foot) foot.querySelectorAll(".zpager").forEach(function (el) { el.remove(); });
    if (foot && pages.length > 1) {
      foot.insertAdjacentHTML("beforeend", ' <span class="zpager"><button type="button" class="pg" data-zpg="-1"' + (p <= 0 ? " disabled" : "") + '>‹</button> ' + (p + 1) + "/" + pages.length + ' <button type="button" class="pg" data-zpg="1"' + (p >= pages.length - 1 ? " disabled" : "") + ">›</button></span>");
    }
  }
  /* oplevering */
  var PLAN = [
    { id: "besteld", tijd: "Fase 1", titel: "Besteld", tekst: "Bestellingen per leverancier" },
    { id: "geleverd", tijd: "Fase 1", titel: "Geleverd", tekst: "Leveringen binnen in de hal" },
    { id: "hal", tijd: "Fase 2", titel: "Productie & montage in de hal", tekst: "Zagen, HSB, dak, elektra, bekleding, schuifpuien" },
    { id: "fundering", tijd: "Fase 3", titel: "Schroefpalen & fundering bij de klant", tekst: "Kruismaten en waterpas" },
    { id: "plaatsen", tijd: "Fase 3", titel: "Overkapping plaatsen", tekst: "Gemonteerde overkapping plaatsen" },
    { id: "oplevering", tijd: "Fase 3", titel: "Oplevering", tekst: "Eindcontrole, foto's, handtekening klant" }
  ];
  function oplData() {
    if (!state.oplev) state.oplev = {};
    var o = state.oplev[state.order];
    if (!o) o = state.oplev[state.order] = { eind: {}, fotos: [], sig: "", klant: "", datum: "" };
    o.eind = o.eind || {}; o.fotos = o.fotos || [];
    return o;
  }
  function vandaag() {
    var d = new Date();
    return String(d.getDate()).padStart(2, "0") + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + d.getFullYear();
  }
  function opleverPaneel() {
    var o = oplData();
    var fotos = o.fotos.map(function (f, i) {
      return '<span class="opl-foto"><img src="' + f + '" alt="Opleverfoto ' + (i + 1) + '"><button type="button" data-foto-weg="' + i + '" aria-label="Foto ' + (i + 1) + ' verwijderen">✕</button></span>';
    }).join("");
    return '<div class="side-head"><h2>Oplevering</h2><button type="button" class="qr-knop" data-videoqr="1" aria-label="QR-code video-instructie van deze stap">QR video-instructie</button></div>' +
      '<div class="opl-vak opl-fotovak"><div class="opl-sig-kop"><span>Foto\'s</span><span class="opl-leeg">' + o.fotos.length + ' van max. 6</span></div>' +
      (fotos ? '<div class="opl-fotos">' + fotos + '</div>' : '') +
      '<label class="opl-foto-knop">📷 Foto / camera<input type="file" id="oplFotoInput" accept="image/*" capture="environment" multiple hidden></label></div>' +
      '<div class="opl-sig-rij"><div class="opl-sig-kop"><span>Handtekening klant</span><button type="button" class="opl-klein" id="oplSigWis">Wissen</button></div>' +
      '<canvas id="oplSig" class="opl-sig" aria-label="Handtekeningvlak"></canvas>' +
      '<div class="opl-velden"><label><span class="sr">Naam klant</span><input type="text" id="oplKlant" aria-label="Naam klant" maxlength="60" value="' + esc(o.klant || "") + '" placeholder="Naam klant"></label>' +
      '<label><span class="sr">Datum</span><input type="text" id="oplDatum" aria-label="Datum oplevering" maxlength="10" value="' + esc(o.datum || vandaag()) + '" placeholder="dd-mm-jjjj"></label></div></div>' +
      '<div class="opl-info"><strong>' + esc(orderCode()) + ' · ' + esc(ORDERS[state.order].label) + '</strong>' +
      '<span>Foto\'s en handtekening worden op dit apparaat bewaard. Het opleverrapport staat onder Extra.</span></div>';
  }

  function renderSide() {
    var n = state.step;
    var h;
    if (n === 3) h = zaagPaneel();
    else if (n === 12) h = opleverPaneel();
    else if (n === 1 || n === 2) h = inkoopZijpaneel(n);
    else h = lijstPaneel(n);
    $("sidePane").innerHTML = h;
    document.body.classList.toggle("stap-zaag", n === 3);
    document.body.classList.toggle("stap-inkoop", n === 1 || n === 2);
    document.body.classList.toggle("stap-oplever", n === 12);
    if (n === 3) zaagPagineren(); else pagineer();
    if (n === 12) sigInit();
  }

  /* paginering: toon alleen de items die passen */
  function pagineer() {
    var lijst = $("lijst");
    if (!lijst) return;
    var items = Array.prototype.slice.call(lijst.querySelectorAll(".lijst-item"));
    if (!items.length) return;
    items.forEach(function (el) { el.hidden = false; el.style.flex = ""; });
    if ((state.step === 1 || state.step === 2) && window.innerWidth > 700 && lijst.classList.contains("lev-datums")) {
      lijst.parentElement.querySelectorAll(".zpager").forEach(function (el) { el.remove(); });
      return;
    }
    var avail = lijst.clientHeight - 1;
    var key = "s" + state.step + (state.step === 12 ? state.oplTab : "");
    var pages = [];
    var cur = [], used = 0;
    var gap = 4;
    items.forEach(function (el) {
      var hh = el.offsetHeight + gap;
      if (cur.length && used + hh > avail + 1) { pages.push(cur); cur = []; used = 0; }
      cur.push(el); used += hh;
    });
    if (cur.length) pages.push(cur);
    var p = Math.min(state.pages[key] || 0, pages.length - 1);
    state.pages[key] = p;
    function toon(pg) { items.forEach(function (el) { el.hidden = true; }); pg.forEach(function (el) { el.hidden = false; }); }
    // veiligheidsmarge: als de pagina toch 1-3 px overloopt, schuift het laatste item door
    for (var q = 0; q < pages.length; q++) {
      toon(pages[q]);
      var guard = 0;
      while (pages[q].length > 1 && lijst.scrollHeight > lijst.clientHeight && guard++ < 10) {
        var mv = pages[q].pop();
        if (q + 1 < pages.length) pages[q + 1].unshift(mv); else pages.push([mv]);
        toon(pages[q]);
      }
    }
    p = Math.min(p, pages.length - 1);
    state.pages[key] = p;
    toon(pages[p]);
    var slot = $("sidePane").querySelector('[data-pgslot="lijst"]');
    // pager kan de kop hoger maken: dan opnieuw indelen met de kleinere lijst
    if (slot && pages.length > 1 && !slot.innerHTML && !pagineer.opnieuw) {
      slot.innerHTML = pagerHtml(key, p, pages.length);
      pagineer.opnieuw = true;
      try { pagineer(); } finally { pagineer.opnieuw = false; }
      return;
    }
    var html = pagerHtml(key, p, pages.length);
    if (slot) slot.innerHTML = html;
    else if (html) {
      var tabs = $("sidePane").querySelector(".opl-tabs");
      if (tabs && !tabs.querySelector(".pager")) tabs.insertAdjacentHTML("beforeend", html);
    }
  }

  /* ---------------- onderbalk ---------------- */
  function renderBottom() {
    var st = stepDef();
    var f = FASES[st.fase - 1];
    $("bottomMid").innerHTML = '<span class="bm-lang">Fase ' + f.n + " · " + esc(f.mid) + " · stap " + st.n + ' van 12</span><span class="bm-kort">F' + f.n + " · stap " + st.n + "/12</span>";
    $("btnPrev").disabled = st.n === 1;
    var nx = $("btnNext");
    if (st.n === 12) { nx.textContent = isDone(12) ? "Oplevering afgerond ✓" : "Oplevering afronden ✓"; }
    else nx.textContent = "Volgende stap →";
  }

  function renderTop() {
    $("revStamp").textContent = isRev8c() ? bronTekst() : "voorbeeld";
    $("revOrder").textContent = orderCode();
    $("orderChip").textContent = orderCode() + " · " + ORDERS[state.order].label;
    document.documentElement.setAttribute("data-theme", state.theme);
    document.body.classList.toggle("tv", !!state.tv);
  }

  var rendering = false;
  function render() {
    if (rendering) return;
    LEV = perLeverancier() ? REGISTER_LEV : OUDE_LEV;
    rendering = true;
    try {
      document.body.classList.toggle("stap-zaag", state.step === 3);
      document.body.classList.toggle("stap-inkoop", state.step === 1 || state.step === 2);
      document.body.classList.toggle("stap-oplever", state.step === 12);
      $("stage").style.gridTemplateColumns = "";
      renderTop();
      renderProgress();
      renderDraw();
      renderSide();
      if (state.step === 1 || state.step === 2) inkoopPagineren();
      renderBottom();
      if (!$("extraModal").hidden) renderExtra();
    } finally { rendering = false; }
  }

  function verplichtOpen(n) {
    var st = stepDef(n);
    return !!st.verplicht && !isChk("v" + n);
  }
  function go(n, markeerVorige) {
    n = Math.min(12, Math.max(1, n));
    if (markeerVorige && n > state.step) {
      state.done[K(state.step)] = true;
    }
    state.step = n;
    state.sel = null;
    save(); render();
  }

  /* ---------------- Extra ---------------- */
  function renderExtra() {
    var th = state.theme;
    var h = '<section class="ex-sec"><h3>PDF-downloads</h3><div class="ex-rij">' +
      '<button type="button" class="ex-btn" data-pdf="werkboekje" id="btnPdfBoek">Alle werktekeningen A4 (PDF)</button>' +
      '<button type="button" class="ex-btn" data-pdf="elektra" id="btnPdfElek">Elektra E-01 (PDF)</button><button type="button" class="ex-btn" id="oplExpPdf">Opleverrapport (PDF)</button><button type="button" class="ex-btn" id="oplExpJson">Oplevergegevens (JSON)</button></div>' +
      '<p class="ex-noot">Uit de tekeninggenerator, ' + esc(WT.ronde || '') + '.</p></section>';
    h += '<section class="ex-sec"><h3>Thema</h3><div class="ex-rij">' +
      [["licht", "Licht"], ["donker", "Donker"], ["contrast", "Hoog contrast"]].map(function (t) {
        return '<button type="button" class="ex-btn' + (th === t[0] ? " on" : "") + '" data-theme-set="' + t[0] + '" aria-pressed="' + (th === t[0]) + '">' + t[1] + "</button>";
      }).join("") + "</div></section>";
    h += '<section class="ex-sec"><h3>Weergave</h3><div class="ex-rij"><button type="button" class="ex-btn' + (state.tv ? " on" : "") + '" id="btnTvToggle" aria-pressed="' + !!state.tv + '">TV-weergave ' + (state.tv ? "aan" : "uit") + "</button></div></section>";
    h += '<section class="ex-sec"><h3>Order</h3><div class="ex-rij"><label class="ex-lbl" for="orderSel">Order</label><select id="orderSel">' +
      Object.keys(ORDERS).map(function (k) { return '<option value="' + k + '"' + (k === state.order ? " selected" : "") + ">" + ORDERS[k].code + " · " + ORDERS[k].label + "</option>"; }).join("") +
      '</select><button type="button" class="ex-btn" id="btnOrderQr">Order-QR</button><button type="button" class="ex-btn" id="btnVideoQr">QR-video-instructie</button></div></section>';
    h += '<section class="ex-sec"><h3>Controle werkvoorbereiding</h3><div class="ex-rij"><button type="button" class="ex-btn" id="btnAiExtra">Zaaglijst- en tekeningcontrole</button></div></section>';
    h += '<section class="ex-sec"><h3>Voortgang</h3><div class="ex-rij"><button type="button" class="ex-btn gevaar" id="btnReset">Voortgang resetten</button></div></section>';
    $("extraBody").innerHTML = h;
  }
  function openExtra() { renderExtra(); $("extraModal").hidden = false; $("btnExtra").setAttribute("aria-expanded", "true"); }
  function closeExtra() { $("extraModal").hidden = true; $("btnExtra").setAttribute("aria-expanded", "false"); }

  function openQr(soort) {
    var code = orderCode();
    var body = $("qrBody");
    if (soort === "order") {
      var svg = (window.ORDER_QR && window.ORDER_QR[code]) || "";
      var url = LIVE + "?order=" + encodeURIComponent(code) + "&v=" + VERSIE;
      $("qrTitle").textContent = "Order-QR";
      $("qrSub").textContent = code + " · " + revTekst();
      body.innerHTML = (svg ? '<div class="qr-svg">' + svg + "</div>" : '<p>Voor deze order is geen QR-code beschikbaar.</p>') + '<p class="qr-url">' + esc(url) + "</p><p>Scan de QR-code op het werkboekje of de pakbon om deze order en revisie direct te openen.</p>";
    } else {
      var n = Math.min(7, state.step);
      var s2 = (window.QR_SVG && window.QR_SVG[n]) || "";
      $("qrTitle").textContent = "QR-video-instructie";
      $("qrSub").textContent = "Stap " + state.step + " · " + stepDef().titel;
      body.innerHTML = (s2 ? '<div class="qr-svg">' + s2 + "</div>" : "<p>QR-code niet beschikbaar.</p>") + "<p>Video-instructie (koppelbaar per stap). Zolang er geen video is gekoppeld, opent de code deze stap in de werkplaatsgids.</p>";
    }
    closeExtra();
    $("qrModal").hidden = false;
  }

  /* ---------------- PDF ---------------- */
  function downloadPdf(key, btn) {
    var bundel = WT.bundel;
    if (!bundel) { toast("De PDF van de tekeninggenerator ontbreekt."); return; }
    var a = document.createElement("a");
    a.href = bundel + "?v=" + VERSIE;
    a.download = bundel.split("/").pop();
    if (key === "elektra") { a.href = "werktekeningen/pdf/E-01.pdf?v=" + VERSIE; a.download = "E-01.pdf"; }
    document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------------- handtekening ---------------- */
  var sigTekent = false, sigVorige = null, sigVuil = false;
  function sigInit() {
    var c = $("oplSig");
    if (!c) return;
    var r = c.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.max(10, Math.round(r.width * dpr));
    c.height = Math.max(10, Math.round(r.height * dpr));
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    var o = oplData();
    if (o.sig) { var img = new Image(); img.onload = function () { ctx.drawImage(img, 0, 0, c.width, c.height); }; img.src = o.sig; }
    function pos(e) { var b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height]; }
    c.onpointerdown = function (e) { e.preventDefault(); sigTekent = true; sigVuil = false; try { c.setPointerCapture(e.pointerId); } catch (x) {} sigVorige = pos(e); };
    c.onpointermove = function (e) {
      if (!sigTekent) return;
      e.preventDefault();
      var p = pos(e);
      ctx.strokeStyle = "#10243a"; ctx.lineWidth = 2.4 * dpr; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(sigVorige[0], sigVorige[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      sigVorige = p; sigVuil = true;
    };
    function einde() { if (!sigTekent) return; sigTekent = false; if (sigVuil) { oplData().sig = c.toDataURL("image/png"); save(); } }
    c.onpointerup = einde; c.onpointercancel = einde;
  }

  function verkleinFoto(file, cb) {
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var max = 640, s = Math.min(1, max / Math.max(img.width, img.height));
      var cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.width * s)); cv.height = Math.max(1, Math.round(img.height * s));
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cb(cv.toDataURL("image/jpeg", 0.62));
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  }

  function downloadBlob(blob, naam) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = naam;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function rapportRegels() {
    var o = oplData();
    var L = [];
    L.push("OPLEVERINGSRAPPORT · Tuinoverkapping Twente");
    L.push("Order " + orderCode() + " · " + revTekst() + " · " + ORDERS[state.order].label);
    L.push("");
    L.push("MONTAGE-DAGPLANNING");
    PLAN.forEach(function (p) {
      var s = o.plan[p.id] || {};
      L.push((s.ok ? "[x] " : "[ ] ") + p.tijd + "  " + p.titel + (s.note ? "  · notitie: " + s.note : ""));
    });
    L.push("");
     L.push("Foto's: " + o.fotos.length);
    L.push("Klant: " + (o.klant || "-"));
    L.push("Datum: " + (o.datum || vandaag()));
    L.push("Handtekening: " + (o.sig ? "geplaatst (zie hieronder)" : "ontbreekt"));
    return L;
  }

  function dataUrlBytes(u) {
    var bin = atob(u.split(",")[1]);
    var a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function naarJpeg(src, max, cb) {
    if (!src) { cb(null); return; }
    var img = new Image();
    img.onload = function () {
      var s = Math.min(1, max / Math.max(img.width, img.height));
      var cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.width * s)); cv.height = Math.max(1, Math.round(img.height * s));
      var ctx = cv.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      cb({ data: dataUrlBytes(cv.toDataURL("image/jpeg", 0.7)), w: cv.width, h: cv.height });
    };
    img.onerror = function () { cb(null); };
    img.src = src;
  }
  function pdfTekst(t) {
    var map = { "✓": "v", "·": "-", "–": "-", "×": "x", "’": "'", "“": '"', "”": '"' };
    var out = "";
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (map[ch]) ch = map[ch];
      var code = ch.charCodeAt(0);
      if (code > 255) ch = "?";
      if (ch === "(" || ch === ")" || ch === "\\") out += "\\";
      out += ch;
    }
    return out;
  }
  function bouwPdf(regels, sig, fotos) {
    var enc = new TextEncoder();
    var objs = [];
    function add(parts) { objs.push(parts); return objs.length; }
    var pages = [];
    var content = "BT /F1 16 Tf 40 800 Td (" + pdfTekst(regels[0]) + ") Tj ET\n";
    var y = 776;
    for (var i = 1; i < regels.length; i++) {
      var bold = /^[A-Z \/]+$/.test(regels[i]) && regels[i].length > 3;
      content += "BT /F1 " + (bold ? 12 : 10) + " Tf 40 " + y + " Td (" + pdfTekst(regels[i]) + ") Tj ET\n";
      y -= regels[i] === "" ? 10 : 15;
    }
    var imgs = [];
    if (sig) {
      y -= 6;
      var sw = 220, sh = Math.round(sw * sig.h / sig.w);
      if (sh > 90) { sh = 90; sw = Math.round(sh * sig.w / sig.h); }
      content += "q " + sw + " 0 0 " + sh + " 40 " + (y - sh) + " cm /Im0 Do Q\n";
      content += "BT /F1 9 Tf 40 " + (y - sh - 12) + " Td (Handtekening klant) Tj ET\n";
      y -= sh + 24;
      imgs.push(sig);
    }
    var fx = 40;
    fotos.forEach(function (f, k) {
      var fw = 160, fh = Math.round(fw * f.h / f.w);
      if (fh > 120) { fh = 120; fw = Math.round(fh * f.w / f.h); }
      if (y - fh < 40) return;
      content += "q " + fw + " 0 0 " + fh + " " + fx + " " + (y - fh) + " cm /Im" + imgs.length + " Do Q\n";
      imgs.push(f);
      fx += fw + 12;
      if (fx + 160 > 555) { fx = 40; y -= fh + 10; }
    });
    var fontId = null;
    var imgIds = [];
    // reserve ids: 1 catalog, 2 pages, 3 page, 4 content, 5 font, then images
    var nImgs = imgs.length;
    var kids = "3 0 R";
    var xobj = imgs.map(function (f, k) { return "/Im" + k + " " + (6 + k) + " 0 R"; }).join(" ");
    var parts = [];
    parts.push("<< /Type /Catalog /Pages 2 0 R >>");
    parts.push("<< /Type /Pages /Kids [" + kids + "] /Count 1 >>");
    parts.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> /XObject << " + xobj + " >> >> /Contents 4 0 R >>");
    parts.push({ stream: enc.encode(content) });
    parts.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    imgs.forEach(function (f) {
      parts.push({ dict: "<< /Type /XObject /Subtype /Image /Width " + f.w + " /Height " + f.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + f.data.length + " >>", stream: f.data });
    });
    var chunks = [enc.encode("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")];
    // binary comment
    chunks = [new Uint8Array([0x25,0x50,0x44,0x46,0x2d,0x31,0x2e,0x34,0x0a,0x25,0xe2,0xe3,0xcf,0xd3,0x0a])];
    var len = chunks[0].length;
    var offsets = [];
    parts.forEach(function (p, idx) {
      offsets.push(len);
      var head, body;
      if (typeof p === "string") { head = enc.encode((idx + 1) + " 0 obj\n" + p + "\nendobj\n"); chunks.push(head); len += head.length; return; }
      var dict = p.dict || ("<< /Length " + p.stream.length + " >>");
      head = enc.encode((idx + 1) + " 0 obj\n" + dict + "\nstream\n");
      var tail = enc.encode("\nendstream\nendobj\n");
      chunks.push(head, p.stream, tail);
      len += head.length + p.stream.length + tail.length;
    });
    var xref = "xref\n0 " + (parts.length + 1) + "\n0000000000 65535 f \n";
    offsets.forEach(function (o) { xref += String(o).padStart(10, "0") + " 00000 n \n"; });
    xref += "trailer\n<< /Size " + (parts.length + 1) + " /Root 1 0 R >>\nstartxref\n" + len + "\n%%EOF\n";
    chunks.push(enc.encode(xref));
    return new Blob(chunks, { type: "application/pdf" });
  }
  function exporteerPdf() {
    var o = oplData();
    naarJpeg(o.sig, 500, function (sig) {
      var fotos = o.fotos.slice(0, 6), klaar = [], n = 0;
      if (!fotos.length) { downloadBlob(bouwPdf(rapportRegels(), sig, []), "Opleverrapport-" + orderCode() + ".pdf"); return; }
      fotos.forEach(function (f, i) {
        naarJpeg(f, 480, function (j) {
          klaar[i] = j; n++;
          if (n === fotos.length) downloadBlob(bouwPdf(rapportRegels(), sig, klaar.filter(Boolean)), "Opleverrapport-" + orderCode() + ".pdf");
        });
      });
    });
  }
  function exporteerJson() {
    var o = oplData();
    var data = {
      order: orderCode(), revisie: revTekst(), maat: ORDERS[state.order].label,
      dagplanning: PLAN.map(function (p) { var s = o.plan[p.id] || {}; return { blok: p.titel, tijd: p.tijd, klaar: !!s.ok, notitie: s.note || "" }; }),
      fotos: o.fotos, klant: o.klant || "", datum: o.datum || vandaag(), handtekening: o.sig || ""
    };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "Opleverrapport-" + orderCode() + ".json");
  }

  /* ---------------- events ---------------- */
  $("btnPrev").addEventListener("click", function () { go(state.step - 1, false); });
  $("btnNext").addEventListener("click", function () {
    if (state.step === 12) {
      state.done[K(12)] = true; save(); render(); toast("Oplevering afgerond.");
      return;
    }
    go(state.step + 1, true);
  });
  $("progress").addEventListener("click", function (e) {
    var b = e.target.closest("[data-goto]");
    if (b) go(parseInt(b.getAttribute("data-goto"), 10), false);
  });
  $("btnExtra").addEventListener("click", openExtra);
  $("btnExtraClose").addEventListener("click", closeExtra);
  $("extraModal").addEventListener("click", function (e) { if (e.target === $("extraModal")) closeExtra(); });
  $("btnQrClose").addEventListener("click", function () { $("qrModal").hidden = true; });
  $("qrModal").addEventListener("click", function (e) { if (e.target === $("qrModal")) $("qrModal").hidden = true; });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeExtra(); $("qrModal").hidden = true; closeLightbox(); }
  });

  $("extraModal").addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-pdf]"))) { downloadPdf(t.getAttribute("data-pdf"), t); return; }
    if ((t = e.target.closest("[data-theme-set]"))) { state.theme = t.getAttribute("data-theme-set"); save(); render(); return; }
    if (e.target.closest("#btnTvToggle")) { state.tv = !state.tv; save(); render(); return; }
    if (e.target.closest("#btnAiExtra")) { closeExtra(); var ab = $("btnAiCheck"); if (ab) ab.click(); return; }
    if (e.target.closest("#oplExpPdf")) { exporteerPdf(); return; }
    if (e.target.closest("#oplExpJson")) { exporteerJson(); return; }
    if (e.target.closest("#btnOrderQr")) { openQr("order"); return; }
    if (e.target.closest("#btnVideoQr")) { openQr("video"); return; }
    if (e.target.closest("#btnReset")) {
      if (!confirm("Voortgang van deze order resetten? Alle vinkjes, foto's en de handtekening worden gewist.")) return;
      var order = state.order, theme = state.theme;
      state = { step: 1, order: order, theme: theme, tv: false, done: {}, chk: {}, dat: {}, blad: {}, zcat: "alle", zpos: 0, sel: null, pages: {}, oplTab: "controles", oplev: {} };
      save(); closeExtra(); render(); toast("Voortgang gereset.");
    }
  });
  $("extraModal").addEventListener("change", function (e) {
    if (e.target.id === "orderSel") {
      state.order = ORDERS[e.target.value] ? e.target.value : "4000x3000";
      state.sel = null; state.zpos = 0;
      try {
        var u = new URL(location.href);
        u.searchParams.set("order", orderCode());
        history.replaceState(null, "", u.pathname + u.search + u.hash);
      } catch (x) {}
      save(); render();
    }
  });

  $("drawPane").addEventListener("click", function (e) {
    if (e.target.closest("[data-strip]")) { stripDicht = !stripDicht; renderDraw(); return; }
    var zb = e.target.closest("[data-zblad]");
    if (zb) { state.zblad = zb.getAttribute("data-zblad"); render(); return; }
    var ip = e.target.closest("[data-inkpg]");
    if (ip) { var ki = "ink" + state.step; state.pages[ki] = Math.max(0, (state.pages[ki] || 0) + parseInt(ip.getAttribute("data-inkpg"), 10)); renderDraw(); return; }
    var b = e.target.closest("[data-blad]");
    if (b) { state.blad[K(state.step)] = b.getAttribute("data-blad"); state.sel = null; save(); render(); return; }
    var z = e.target.closest("[data-zone]");
    if (z) {
      var i = parseInt(z.getAttribute("data-zone"), 10);
      state.sel = state.sel === i ? null : i;
      render();
      if (state.sel !== null) toonRijInLijst(i);
      return;
    }
    var img = e.target.closest(".sheet-box");
    if (img) {
      var im = img.querySelector("img");
      if (im) openLightbox(im.src, im.alt);
    }
  });
  function toonRijInLijst(i) {
    var lijst = $("lijst");
    if (!lijst) return;
    var items = stapItems(state.step);
    var idx = -1;
    items.forEach(function (it, k) { if (it.row === i) idx = k; });
    if (idx < 0) return;
    // zoek de pagina waarin dit item valt door pagina's te doorlopen
    var key = "s" + state.step;
    var guard = 0;
    while (guard++ < 20) {
      var el = lijst.querySelector('.lijst-item[data-i="' + idx + '"]');
      if (el && !el.hidden) break;
      var before = state.pages[key] || 0;
      // bepaal richting: kijk naar zichtbare indices
      var vis = Array.prototype.filter.call(lijst.querySelectorAll(".lijst-item"), function (x) { return !x.hidden; }).map(function (x) { return +x.getAttribute("data-i"); });
      state.pages[key] = idx < vis[0] ? before - 1 : before + 1;
      if (state.pages[key] < 0) { state.pages[key] = 0; break; }
      renderSide();
      lijst = $("lijst");
    }
  }

  $("sidePane").addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-chk]"))) {
      var k = t.getAttribute("data-chk");
      setChk(k, !isChk(k)); save(); renderSide(); return;
    }
    if ((t = e.target.closest("[data-sel]"))) {
      var i = parseInt(t.getAttribute("data-sel"), 10);
      state.sel = state.sel === i ? null : i;
      // toon het blad van deze regel als het bij deze stap hoort
      var b = bladOf(rows()[i]);
      if (state.sel !== null && stepDef().bladen.some(function (x) { return x[0] === b; })) state.blad[K(state.step)] = b;
      save(); render(); return;
    }
    if ((t = e.target.closest("[data-pg]"))) {
      var key = t.getAttribute("data-pg");
      state.pages[key] = Math.max(0, (state.pages[key] || 0) + parseInt(t.getAttribute("data-dir"), 10));
      renderSide(); return;
    }
    if ((t = e.target.closest("[data-videoqr]"))) { openQr("video"); return; }
    if ((t = e.target.closest("[data-zcat]"))) {
      state.zcat = t.getAttribute("data-zcat"); state.zpos = 0; state.zblad = null; state.zfollow = true; save(); render(); return;
    }
    if ((t = e.target.closest("[data-zcatnav]"))) {
      var catsN = zaagCatsActief();
      var ciN = catsN.map(function (c) { return c.id; }).indexOf(state.zcat);
      var ni = ciN + parseInt(t.getAttribute("data-zcatnav"), 10);
      if (ni >= 0 && ni < catsN.length) { state.zcat = catsN[ni].id; state.zpos = 0; state.zblad = null; state.zfollow = true; save(); render(); }
      return;
    }
    if ((t = e.target.closest("[data-zsel]"))) {
      state.zpos = parseInt(t.getAttribute("data-zsel"), 10); state.zblad = null; save(); render(); return;
    }
    if ((t = e.target.closest("[data-zpg]"))) {
      var kz = "z-" + state.zcat;
      state.pages[kz] = Math.max(0, (state.pages[kz] || 0) + parseInt(t.getAttribute("data-zpg"), 10));
      state.zfollow = false; save(); renderSide(); return;
    }
    if ((t = e.target.closest("[data-zdir]"))) {
      var lijst = zaagLijst();
      state.zpos = Math.min(lijst.length - 1, Math.max(0, state.zpos + parseInt(t.getAttribute("data-zdir"), 10)));
      state.zblad = null;
      save(); render(); return;
    }
    if ((t = e.target.closest("[data-zk]"))) {
      var LG = zaagLijst();
      var gp = LG[parseInt(t.getAttribute("data-zk"), 10)];
      if (!gp) return;
      var nieuw = !groepOk(gp);
      gp.ids.forEach(function (j) { setChk("z" + j, nieuw); });
      // ga automatisch naar de volgende open zaagregel
      if (nieuw) {
        for (var q = state.zpos + 1; q < LG.length; q++) if (!groepOk(LG[q])) { state.zpos = q; break; }
      }
      state.zblad = null;
      save(); render(); return;
    }
    if ((t = e.target.closest("[data-opltab]"))) { state.oplTab = t.getAttribute("data-opltab"); save(); renderSide(); return; }
    if ((t = e.target.closest("[data-eind]"))) {
      var o = oplData(), id = t.getAttribute("data-eind");
      o.eind[id] = !o.eind[id]; save(); renderSide(); return;
    }
    if ((t = e.target.closest("[data-foto-weg]"))) { oplData().fotos.splice(parseInt(t.getAttribute("data-foto-weg"), 10), 1); save(); renderSide(); return; }
    if (e.target.closest("#oplSigWis")) { oplData().sig = ""; save(); renderSide(); return; }
    if (e.target.closest("#oplExpPdf")) { exporteerPdf(); return; }
    if (e.target.closest("#oplExpJson")) { exporteerJson(); return; }
  });
  $("sidePane").addEventListener("input", function (e) {
    var el = e.target;
    if (el.matches && el.matches("[data-dat]")) { state.dat[K(el.getAttribute("data-dat"))] = el.value; save(); }
    else if (el.id === "oplKlant") { oplData().klant = el.value; save(); }
    else if (el.id === "oplDatum") { oplData().datum = el.value; save(); }
  });
  $("sidePane").addEventListener("change", function (e) {
    if (e.target.id !== "oplFotoInput") return;
    var files = Array.prototype.slice.call(e.target.files || []);
    var o = oplData();
    files = files.slice(0, Math.max(0, 6 - o.fotos.length));
    var left = files.length;
    if (!left) { if ((e.target.files || []).length) toast("Maximaal 6 foto's per oplevering."); return; }
    files.forEach(function (f) {
      verkleinFoto(f, function (d) { if (d) o.fotos.push(d); left--; if (left === 0) { save(); renderSide(); } });
    });
  });

  function openLightbox(src, alt) {
    var lb = $("revitLightbox");
    var im = $("revitLightboxImg");
    im.src = src; im.alt = alt || "Werktekening";
    lb.hidden = false;
    zetLightboxOverlay();
    im.onload = zetLightboxOverlay;
  }
  function zetLightboxOverlay() {
    var lb = $("revitLightbox"), im = $("revitLightboxImg");
    if (!lb || !im) return;
    var old = lb.querySelector(".lightbox-overlay");
    if (old) old.remove();
    if (lb.hidden) return;
    var blad = huidigBlad(), m = bladMeta(blad);
    if (!isRev8c() || !im.src || im.src.split("?")[0].indexOf(m.src || "___") < 0) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = overlaySvg(blad, tekeningSelectie(), false);
    var svg = tmp.firstChild;
    if (!svg || !svg.querySelector(".hl-on")) return;
    var ir = im.getBoundingClientRect(), lr = lb.getBoundingClientRect();
    var nw = im.naturalWidth || m.w, nh = im.naturalHeight || m.h;
    var sc = Math.min(ir.width / nw, ir.height / nh);
    var w = nw * sc, h = nh * sc;
    svg.classList.add("lightbox-overlay");
    svg.style.left = (ir.left - lr.left + (ir.width - w) / 2) + "px";
    svg.style.top = (ir.top - lr.top + (ir.height - h) / 2) + "px";
    svg.style.width = w + "px"; svg.style.height = h + "px";
    lb.appendChild(svg);
  }
  function closeLightbox() { $("revitLightbox").hidden = true; }
  $("btnLightboxClose").addEventListener("click", closeLightbox);
  $("revitLightbox").addEventListener("click", closeLightbox);

  var rt;
  window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(render, 80); });
  window.addEventListener("orientationchange", function () { setTimeout(render, 150); });

  render();
  window.__werkplaats = { state: function () { return state; }, render: render };
})();
