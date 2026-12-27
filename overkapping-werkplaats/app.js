/* Werkplaats- & Montagegids - Tuinoverkapping Twente */
(function () {
  "use strict";

  var STORE = "tt-werkplaats-gids-v1";
  var BASE_URL = "https://monoshort.github.io/overkapping-werkplaats/?v=werkplaats20261226d";

  /* Video-instructie per stap: vul hier later de echte videolink in.
     Leeg = de QR-code opent deze stap in de werkplaatsgids. */
  var VIDEO_LINKS = { 1: "", 2: "", 3: "", 4: "", 5: "", 6: "", 7: "" };

  var STEPS = [
    { n: 1, short: "Overzicht & lijst", title: "Overzicht & lijst",
      checks: ["Materiaallijst gecontroleerd", "Zaaglijst compleet en afgevinkt", "Hout en platen op maat gezaagd", "Alles per onderdeel klaargelegd"] },
    { n: 2, short: "Funderingsbalken", title: "Funderingsbalken",
      checks: ["Schroefpalen op maat ingedraaid", "Kruismaten gecontroleerd (max. 5 mm verschil)", "Aluminium funderingsbalken 60×110×5 mm geplaatst", "Alles waterpas en vastgezet"] },
    { n: 3, short: "Wanden", title: "Wanden (HSB)",
      checks: ["Stijlen h.o.h. 610 mm geplaatst", "HSB-frame haaks en vlak", "Bekleding gestart vanaf de hoek, groefkant, hele plank", "Alleen de eindplank geschulpt (minimaal 30 mm)"] },
    { n: 4, short: "Schuifpuien", title: "Schuifpuien",
      checks: ["Onderrail 25 mm en bovengeleider 60 mm gemonteerd", "Zij-U-profielen 40 mm geplaatst", "Glaspanelen 10 mm gehard glas geplaatst", "Meenemers, borstels en RAL-eindkapjes gemonteerd"] },
    { n: 5, short: "Dakconstructie", title: "Dakconstructie (prefab)",
      checks: ["Balklaag h.o.h. 610 mm klaar", "Witte Okoumé-plafondplaat onderop", "DAK OMGEDRAAID", "OSB, PIR, EPDM, daktrim en boei-zetwerk aangebracht"] },
    { n: 6, short: "Samenbouwen", title: "Samenbouwen (op locatie)",
      checks: ["Frame gesteld en waterpas gecontroleerd", "HWA-hoek volgens opdracht", "EPDM-onderuitloop Ø80 in de holle hoekkolom", "Aansluiting vlak tegen de buitenzijde van de schuifpui"] },
    { n: 7, short: "Elektra", title: "Elektra",
      checks: ["Eén 16A-groep, hoofdvoeding in de afgesproken hoek", "Attema AK1 IP65 verdeeldoos geplaatst", "Niko Hydro IP55 dubbele WCD aangesloten", "Spots doorgelust en gewone schakelaar getest"] }
  ];

  var ORDERS = {
    "4000x3000": { label: "4000 × 3000 mm", w: 4000, d: 3000, note: "Voorbeeldopdracht 4000 × 3000 mm" },
    "5000x3500": { label: "5000 × 3500 mm", w: 5000, d: 3500, note: "Voorbeeldopdracht 5000 × 3500 mm" }
  };

  var state = load();

  function load() {
    var s = { step: 1, done: {}, checks: {}, zaag: {}, pak: {}, niels: null, order: "4000x3000", tv: false,
            mode: "werkplaats", theme: "licht", stukken: {}, verplicht: {}, blad: {}, sel: null, zt: 0, zpag: 0, oplev: {}, oplTab: "planning" };
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === "object") {
          s.step = Math.min(7, Math.max(1, parseInt(p.step, 10) || 1));
          s.done = p.done || {};
          s.checks = p.checks || {};
          s.zaag = p.zaag || {};
          s.pak = p.pak || {};
          s.niels = p.niels || null;
          s.order = ORDERS[p.order] ? p.order : "4000x3000";
          s.tv = !!p.tv;
          if (p.mode === "zaagtafel" || p.mode === "tv" || p.mode === "werkplaats" || p.mode === "oplevering") s.mode = p.mode;
          s.oplev = p.oplev || {};
          s.oplTab = p.oplTab === "protocol" ? "protocol" : "planning";
          if (p.theme === "donker" || p.theme === "contrast" || p.theme === "licht") s.theme = p.theme;
          s.stukken = p.stukken || {};
          s.verplicht = p.verplicht || {};
          s.blad = p.blad || {};
          s.zt = parseInt(p.zt, 10) || 0;
        }
      }
    } catch (e) {}
    try {
      var q = new URLSearchParams(location.search || "");
      var qo = (q.get("order") || "").trim().toUpperCase();
      if (qo) {
        if (qo === "TT-5000X3500" || qo === "5000X3500") s.order = "5000x3500";
        else s.order = "4000x3000";
        s.orderGevraagd = qo;
      }
      var qm = (q.get("modus") || "").toLowerCase();
      if (qm === "zaagtafel" || qm === "tv" || qm === "werkplaats" || qm === "oplevering") s.mode = qm;
    } catch (e) {}
    var h = /^#stap-([1-7])$/.exec(location.hash || "");
    if (h) s.step = parseInt(h[1], 10);
    return s;
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {}
  }

  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function nl(v) {
    if (typeof v === "number") {
      var s = (Math.round(v * 100) / 100).toString();
      return s.replace(".", ",");
    }
    return String(v);
  }

  /* ---------------- SVG helpers ---------------- */
  var DIM = "#123a6b";
  function dimH(x1, x2, y, label, opt) {
    opt = opt || {};
    var fs = opt.fs || 34;
    var col = opt.color || DIM;
    var mid = (x1 + x2) / 2;
    var ty = opt.below ? y + fs + 6 : y - 10;
    var a = 12;
    return '<g stroke="' + col + '" stroke-width="3" fill="' + col + '">' +
      '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '"/>' +
      '<line x1="' + x1 + '" y1="' + (y - 12) + '" x2="' + x1 + '" y2="' + (y + 12) + '"/>' +
      '<line x1="' + x2 + '" y1="' + (y - 12) + '" x2="' + x2 + '" y2="' + (y + 12) + '"/>' +
      '<path d="M' + x1 + ' ' + y + ' l' + a + ' -5 v10 z M' + x2 + ' ' + y + ' l-' + a + ' -5 v10 z" stroke="none"/>' +
      '<text x="' + mid + '" y="' + ty + '" text-anchor="middle" font-size="' + fs + '" font-weight="800" stroke="none" font-family="Segoe UI, Arial, sans-serif">' + esc(label) + '</text>' +
      '</g>';
  }
  function dimV(y1, y2, x, label, opt) {
    opt = opt || {};
    var fs = opt.fs || 34;
    var col = opt.color || DIM;
    var mid = (y1 + y2) / 2;
    var tx = opt.right ? x + 12 : x - 12;
    var a = 12;
    return '<g stroke="' + col + '" stroke-width="3" fill="' + col + '">' +
      '<line x1="' + x + '" y1="' + y1 + '" x2="' + x + '" y2="' + y2 + '"/>' +
      '<line x1="' + (x - 12) + '" y1="' + y1 + '" x2="' + (x + 12) + '" y2="' + y1 + '"/>' +
      '<line x1="' + (x - 12) + '" y1="' + y2 + '" x2="' + (x + 12) + '" y2="' + y2 + '"/>' +
      '<path d="M' + x + ' ' + y1 + ' l-5 ' + a + ' h10 z M' + x + ' ' + y2 + ' l-5 -' + a + ' h10 z" stroke="none"/>' +
      '<text transform="translate(' + tx + ' ' + mid + ') rotate(-90)" text-anchor="middle" font-size="' + fs + '" font-weight="800" stroke="none" font-family="Segoe UI, Arial, sans-serif">' + esc(label) + '</text>' +
      '</g>';
  }
  function txt(x, y, s, opt) {
    opt = opt || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + (opt.fs || 30) + '" font-weight="' + (opt.w || 700) + '" fill="' + (opt.fill || "#14201a") + '" text-anchor="' + (opt.anchor || "start") + '" font-family="Segoe UI, Arial, sans-serif"' + (opt.rot ? ' transform="rotate(' + opt.rot + ' ' + x + ' ' + y + ')"' : "") + '>' + esc(s) + '</text>';
  }
  function svgWrap(vb, inner, label) {
    return '<svg class="tek" viewBox="' + vb + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(label) + '" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>';
  }

  /* ---------------- drawings (voorbeeld 4000 × 3000 mm) ---------------- */
  function svgFundering() {
    // plattegrond, schaal 0,2 px/mm; oorsprong linksboven = achterzijde
    var S = 0.2, ox = 230, oy = 120;
    function X(mm) { return ox + mm * S; }
    function Y(mm) { return oy + mm * S; }
    var g = "";
    // funderingsbalken
    g += '<rect x="' + X(0) + '" y="' + Y(0) + '" width="' + 4000 * S + '" height="' + 50 * S + '" fill="#b07a45" stroke="#5a3a1c" stroke-width="3"/>';
    g += '<rect x="' + X(0) + '" y="' + Y(3000 - 60) + '" width="' + 4000 * S + '" height="' + 60 * S + '" fill="#c9ced3" stroke="#4b5258" stroke-width="3"/>';
    g += '<rect x="' + X(0) + '" y="' + Y(0) + '" width="' + 60 * S + '" height="' + 3000 * S + '" fill="#c9ced3" stroke="#4b5258" stroke-width="3"/>';
    g += '<rect x="' + X(4000 - 60) + '" y="' + Y(0) + '" width="' + 60 * S + '" height="' + 3000 * S + '" fill="#c9ced3" stroke="#4b5258" stroke-width="3"/>';
    var piles = [
      [130.5, 2905, "P5", 1000], [290, 2710, "P6", 1000], [3710, 2710, "P8", 1000], [3869.5, 2905, "P7", 1000],
      [130.5, 1891.7, "P13", 800], [3869.5, 1891.7, "P15", 800],
      [130.5, 1102.3, "P12", 800], [3869.5, 1102.3, "P14", 800],
      [130.5, 140, "P1", 1000], [290, 290, "P2", 1000], [1155, 140, "P9", 800], [1997, 140, "P10", 800], [2839, 140, "P11", 800], [3710, 290, "P4", 1000], [3869.5, 140, "P3", 1000]
    ];
    piles.forEach(function (p) {
      var cx = X(p[0]), cy = Y(p[1]);
      g += '<circle cx="' + cx + '" cy="' + cy + '" r="15" fill="' + (p[3] === 1000 ? "#3b3f43" : "#6d7378") + '" stroke="#111" stroke-width="2"/>';
      g += '<circle cx="' + cx + '" cy="' + cy + '" r="6" fill="#fff"/>';
    });
    // labels
    g += txt(X(2000), Y(1500) - 30, "ACHTERZIJDE · dichte HSB-wand", { anchor: "middle", fs: 34, fill: "#5a3a1c" });
    g += txt(X(2000), Y(1500) + 14, "Hardhout 50×150 funderingsbalk", { anchor: "middle", fs: 30, fill: "#5a3a1c" });
    g += txt(X(2000), Y(1500) + 90, "VOORZIJDE · schuifpui", { anchor: "middle", fs: 34, fill: "#333" });
    g += txt(X(2000), Y(1500) + 134, "Aluminium koker 60×110×5 mm", { anchor: "middle", fs: 30, fill: "#333" });
    g += txt(X(2000), Y(1500) + 200, "● schroefpaal 1000 mm (hoek)   ● schroefpaal 800 mm (midden)", { anchor: "middle", fs: 26, fill: "#333" });
    g += txt(X(3869.5) - 30, Y(2760), "HWA-hoek RA", { anchor: "end", fs: 28, fill: "#b3261e", w: 800 });

    // maatlijnen voorzijde (onder): h.o.h. palen
    var yb = Y(3000) + 70;
    var xs = [130.5, 1155, 1997, 2839, 3869.5];
    var labs = ["1025", "842", "842", "1031"];
    for (var i = 0; i < 4; i++) g += dimH(X(xs[i]), X(xs[i + 1]), yb, labs[i], { fs: 32 });
    g += dimH(X(0), X(4000), yb + 62, "4000 mm", { fs: 44, below: true });
    // maatlijnen links: diepte
    var ys = [140, 1102.3, 1891.7, 2905];
    var ll = ["962", "789", "1013"];
    for (var j = 0; j < 3; j++) g += dimV(Y(ys[j]), Y(ys[j + 1]), ox - 60, ll[j], { fs: 30 });
    g += dimV(Y(0), Y(3000), ox - 140, "3000 mm", { fs: 44 });
    g += txt(X(2000), oy - 40, "Bovenaanzicht fundering · maten in mm", { anchor: "middle", fs: 30, fill: "#3d4a43" });
    return svgWrap("0 0 1180 930", g, "Funderingsplan voorbeeldopdracht 4000 × 3000 mm");
  }

  function svgWanden() {
    var S = 0.2, ox = 150, oy = 150;
    function X(mm) { return ox + mm * S; }
    function Y(z) { return oy + (2772 - z) * S; } // z vanaf onderregel onderkant
    var g = "";
    // frame
    g += '<rect x="' + X(0) + '" y="' + Y(2772) + '" width="' + 4000 * S + '" height="' + (2772 - 0) * S + '" fill="#fbf6ec" stroke="#7a5a2e" stroke-width="3"/>';
    // onderregel, tussenregel, bovenregel
    g += '<rect x="' + X(0) + '" y="' + Y(44) + '" width="' + 4000 * S + '" height="' + 44 * S + '" fill="#e2c08a" stroke="#7a5a2e" stroke-width="2"/>';
    g += '<rect x="' + X(0) + '" y="' + Y(2380) + '" width="' + 4000 * S + '" height="' + 44 * S + '" fill="#e2c08a" stroke="#7a5a2e" stroke-width="2"/>';
    g += '<rect x="' + X(0) + '" y="' + Y(2772) + '" width="' + 4000 * S + '" height="' + 44 * S + '" fill="#e2c08a" stroke="#7a5a2e" stroke-width="2"/>';
    // stijlen: posities linker zijde (mm)
    var studs = [0, 269, 313, 588, 1198, 1808, 2418, 3028, 3638, 3687, 3956];
    studs.forEach(function (u) {
      g += '<rect x="' + X(u) + '" y="' + Y(2336) + '" width="' + 44 * S + '" height="' + (2336 - 44) * S + '" fill="#e2c08a" stroke="#7a5a2e" stroke-width="2"/>';
      g += '<rect x="' + X(u) + '" y="' + Y(2728) + '" width="' + 44 * S + '" height="' + (2728 - 2380) * S + '" fill="#e2c08a" stroke="#7a5a2e" stroke-width="2"/>';
    });
    // tussenregels op 3 hoogtes
    [584, 1168, 1752].forEach(function (z) {
      g += '<rect x="' + X(0) + '" y="' + Y(z + 44) + '" width="' + 4000 * S + '" height="' + 44 * S + '" fill="#ecd2a4" stroke="#7a5a2e" stroke-width="1.5"/>';
    });
    // h.o.h. 610 maatlijn boven (hart stijlen 610, 1220, ...)
    var yt = oy - 50;
    var centers = [610, 1220, 1830, 2440, 3050, 3660];
    g += '<g stroke="#b3261e" stroke-width="3"><line x1="' + X(588) + '" y1="' + yt + '" x2="' + X(3682) + '" y2="' + yt + '"/></g>';
    centers.forEach(function (c) {
      g += '<line x1="' + X(c) + '" y1="' + (yt - 14) + '" x2="' + X(c) + '" y2="' + (yt + 14) + '" stroke="#b3261e" stroke-width="3"/>';
    });
    for (var ci = 0; ci < centers.length - 1; ci++) {
      g += txt((X(centers[ci]) + X(centers[ci + 1])) / 2, yt - 18, "610", { anchor: "middle", fs: 34, w: 900, fill: "#b3261e" });
    }
    g += txt(X(3660) + 30, yt - 18, "h.o.h.", { fs: 30, w: 900, fill: "#b3261e" });
    g += txt(X(2000), yt - 62, "HSB-wand achter · stijlen h.o.h. 610 mm", { anchor: "middle", fs: 38, w: 900, fill: "#b3261e" });
    g += dimH(X(0), X(4000), Y(0) + 70, "4000 mm", { fs: 44, below: true });
    g += dimV(Y(2380), Y(0), ox - 60, "2380", { fs: 34 });
    g += dimV(Y(2772), Y(0), ox - 125, "2772 mm", { fs: 36 });
    // bekledingsregel
    var by = Y(0) + 150;
    g += '<rect x="' + X(0) + '" y="' + by + '" width="' + 4000 * S + '" height="146" rx="10" fill="#fff8ec" stroke="#c9a46a" stroke-width="3"/>';
    g += txt(X(0) + 16, by + 40, "Bekleding: start vanaf de hoek aan de groefkant", { fs: 30, w: 800 });
    g += txt(X(0) + 16, by + 78, "met een HELE plank.", { fs: 30, w: 800 });
    g += txt(X(0) + 16, by + 116, "Alleen de eindplank schulpen → minimaal 30 mm breed.", { fs: 30, w: 800, fill: "#b3261e" });
        return svgWrap("0 0 1060 1000", g, "HSB-wand met stijlen h.o.h. 610 mm");
  }

  function svgSchuifpui() {
    var g = "";
    // vooraanzicht 3-sporige pui voorzijde
    var ox = 90, oy = 110, W = 700, H = 560;
    g += '<rect x="' + ox + '" y="' + oy + '" width="' + W + '" height="26" fill="#3a3f44"/>';
    g += txt(ox + W / 2, oy - 16, "Bovengeleider 60 mm", { anchor: "middle", fs: 30, w: 800 });
    g += '<rect x="' + ox + '" y="' + (oy + H - 14) + '" width="' + W + '" height="14" fill="#9aa1a7" stroke="#555" stroke-width="2"/>';
    g += txt(ox + W / 2, oy + H + 40, "Onderrail 25 mm (geanodiseerd)", { anchor: "middle", fs: 30, w: 800 });
    g += '<rect x="' + ox + '" y="' + (oy + 26) + '" width="22" height="' + (H - 40) + '" fill="#3a3f44"/>';
    g += '<rect x="' + (ox + W - 22) + '" y="' + (oy + 26) + '" width="22" height="' + (H - 40) + '" fill="#3a3f44"/>';
    var pw = (W - 44) / 3 + 26;
    for (var i = 0; i < 3; i++) {
      var px = ox + 22 + i * ((W - 44) / 3) - (i > 0 ? 26 : 0);
      g += '<rect x="' + px + '" y="' + (oy + 30) + '" width="' + pw + '" height="' + (H - 48) + '" fill="#d6ecf5" fill-opacity="0.85" stroke="#5b8aa6" stroke-width="3"/>';
      g += txt(px + pw / 2, oy + H / 2, "Glas " + (i + 1), { anchor: "middle", fs: 32, fill: "#1d4f6b", w: 800 });
      g += txt(px + pw / 2, oy + H / 2 + 40, "1149 × 2315", { anchor: "middle", fs: 26, fill: "#1d4f6b" });
    }
    g += dimV(oy + 30, oy + H - 18, ox - 40, "2315 mm", { fs: 32 });
    g += dimH(ox, ox + W, oy + H + 90, "3 panelen · voorzijde 3-sporig", { fs: 30, below: true });

    // doorsnede rechts
    var sx = 900;
    g += txt(sx, 80, "Doorsnede", { fs: 32, w: 800 });
    g += '<rect x="' + sx + '" y="110" width="200" height="60" fill="#3a3f44"/>';
    g += txt(sx + 215, 150, "Bovengeleider 60 mm", { fs: 28, w: 800 });
    g += '<rect x="' + (sx + 88) + '" y="170" width="22" height="420" fill="#bfe0ef" stroke="#5b8aa6" stroke-width="3"/>';
    g += txt(sx + 215, 380, "10 mm gehard glas", { fs: 28, w: 800 });
    g += '<rect x="' + (sx + 60) + '" y="590" width="80" height="25" fill="#9aa1a7" stroke="#555" stroke-width="2"/>';
    g += txt(sx + 215, 612, "Onderrail 25 mm", { fs: 28, w: 800 });
    g += '<rect x="' + (sx + 40) + '" y="615" width="120" height="60" fill="#c9ced3" stroke="#4b5258" stroke-width="3"/>';
    g += txt(sx + 215, 655, "Alu funderingsbalk 60×110", { fs: 26, w: 700 });
    g += '<rect x="' + (sx - 10) + '" y="200" width="40" height="360" fill="none" stroke="#3a3f44" stroke-width="6"/>';
    g += txt(sx - 10, 740, "Zij-U-profiel 40 mm diep", { fs: 28, w: 800 });
    g += txt(sx - 10, 778, "RAL-eindkapjes · meenemers · borstels", { fs: 28, w: 800 });
    g += txt(sx - 10, 818, "Geen ovale zilveren greep.", { fs: 28, w: 800, fill: "#b3261e" });
    return svgWrap("0 0 1500 860", g, "Deponti Fiano schuifpui");
  }

  function svgDak() {
    var g = "";
    // bovenaanzicht balklaag, achterzijde boven
    var S = 0.145, ox = 160, oy = 120;
    function X(mm) { return ox + mm * S; }
    function Y(mm) { return oy + mm * S; }
    g += '<rect x="' + X(0) + '" y="' + Y(0) + '" width="' + 4000 * S + '" height="' + 3000 * S + '" fill="#fbf6ec" stroke="#7a5a2e" stroke-width="3"/>';
    // zijrandbalken
    g += '<rect x="' + X(0) + '" y="' + Y(0) + '" width="' + 150 * S + '" height="' + 3000 * S + '" fill="#e2c08a" stroke="#7a5a2e" stroke-width="2"/>';
    g += '<rect x="' + X(3850) + '" y="' + Y(0) + '" width="' + 150 * S + '" height="' + 3000 * S + '" fill="#e2c08a" stroke="#7a5a2e" stroke-width="2"/>';
    var beams = [46, 268, 417, 1027, 1637, 2247, 2857];
    beams.forEach(function (y) {
      g += '<rect x="' + X(150) + '" y="' + (Y(y) - 5) + '" width="' + 3700 * S + '" height="10" fill="#d9b27a" stroke="#7a5a2e" stroke-width="2"/>';
    });
    g += '<circle cx="' + X(3810) + '" cy="' + Y(2765) + '" r="11" fill="#1d4f8b"/>';
    g += txt(X(3760), Y(2700), "HWA RA", { anchor: "end", fs: 26, fill: "#1d4f8b", w: 800 });
    g += txt(X(2000), Y(150) , "ACHTER", { anchor: "middle", fs: 24, fill: "#5a3a1c", w: 800 });
    g += txt(X(2000), Y(2960), "VOOR", { anchor: "middle", fs: 24, fill: "#5a3a1c", w: 800 });
    // h.o.h. 610 tussen dakbalken 417-1027-1637-2247
    var marks = [[417, 1027], [1027, 1637], [1637, 2247]];
    var dx = ox - 46;
    g += '<line x1="' + dx + '" y1="' + Y(417) + '" x2="' + dx + '" y2="' + Y(2247) + '" stroke="#b3261e" stroke-width="3"/>';
    [417, 1027, 1637, 2247].forEach(function (y) {
      g += '<line x1="' + (dx - 12) + '" y1="' + Y(y) + '" x2="' + (dx + 12) + '" y2="' + Y(y) + '" stroke="#b3261e" stroke-width="3"/>';
    });
    marks.forEach(function (m) {
      g += '<text transform="translate(' + (dx - 16) + ' ' + ((Y(m[0]) + Y(m[1])) / 2) + ') rotate(-90)" text-anchor="middle" font-size="28" font-weight="900" fill="#b3261e" font-family="Segoe UI, Arial, sans-serif">610</text>';
    });
    g += '<text transform="translate(' + (ox - 112) + ' ' + Y(1500) + ') rotate(-90)" text-anchor="middle" font-size="30" font-weight="900" fill="#b3261e" font-family="Segoe UI, Arial, sans-serif">h.o.h. 610 mm</text>';
    g += dimH(X(0), X(4000), Y(3000) + 56, "4000 mm", { fs: 38, below: true });
    g += dimV(Y(0), Y(3000), X(4000) + 50, "3000 mm", { fs: 34, right: true });
    g += txt(ox, oy - 36, "Balklaag · bovenaanzicht · dakbalken 38×235", { fs: 30, w: 800 });

    // rechts: 5 prefab substappen
    var bx = 1000, by = 60, bw = 560;
    var subs = [
      ["1", "Balklaag h.o.h. 610 mm klaar", false],
      ["2", "Witte Okoumé-plafond onderop", false],
      ["3", "DAK OMDRAAIEN", true],
      ["4", "OSB 18 mm bovenop", false],
      ["5", "PIR + EPDM + daktrim 140", false]
    ];
    subs.forEach(function (st, i) {
      var y = by + i * 150;
      if (st[2]) {
        g += '<rect x="' + bx + '" y="' + y + '" width="' + bw + '" height="128" rx="16" fill="#ff9f1a" stroke="#b35c00" stroke-width="6"/>';
        g += '<circle cx="' + (bx + 64) + '" cy="' + (y + 64) + '" r="40" fill="#fff"/>';
        g += txt(bx + 64, y + 79, st[0], { anchor: "middle", fs: 46, w: 900, fill: "#b35c00" });
        g += txt(bx + 126, y + 80, st[1], { fs: 44, w: 900, fill: "#3d2200" });
      } else {
        g += '<rect x="' + bx + '" y="' + y + '" width="' + bw + '" height="128" rx="16" fill="#f4f7f5" stroke="#1e3d2f" stroke-width="3"/>';
        g += '<circle cx="' + (bx + 64) + '" cy="' + (y + 64) + '" r="40" fill="#1e3d2f"/>';
        g += txt(bx + 64, y + 79, st[0], { anchor: "middle", fs: 46, w: 900, fill: "#fff" });
        if (i === 4) {
          g += txt(bx + 126, y + 56, "PIR + EPDM + daktrim 140", { fs: 32, w: 800 });
          g += txt(bx + 126, y + 98, "+ 90°-boei-zetwerk", { fs: 32, w: 800 });
        } else {
          g += txt(bx + 126, y + 78, st[1], { fs: 28, w: 800 });
        }
      }
      if (i < subs.length - 1) {
        g += '<path d="M' + (bx + 64) + ' ' + (y + 128) + ' v22" stroke="#1e3d2f" stroke-width="5"/>';
      }
    });
    return svgWrap("0 0 1580 830", g, "Dakconstructie: balklaag en prefab-volgorde");
  }

  function svgSamenbouwen() {
    var g = "";
    // vooraanzicht frame
    var ox = 120, oy = 140, W = 760, H = 520;
    g += '<rect x="' + ox + '" y="' + oy + '" width="' + W + '" height="46" fill="#4a4f54"/>';
    g += txt(ox + W / 2, oy + 32, "Dakrand · boei + daktrim", { anchor: "middle", fs: 26, fill: "#fff", w: 800 });
    g += '<rect x="' + ox + '" y="' + (oy + 46) + '" width="60" height="' + (H - 46) + '" fill="#d8c3a0" stroke="#7a5a2e" stroke-width="3"/>';
    g += '<rect x="' + (ox + W - 60) + '" y="' + (oy + 46) + '" width="60" height="' + (H - 46) + '" fill="#d8c3a0" stroke="#7a5a2e" stroke-width="3"/>';
    g += '<rect x="' + (ox + 60) + '" y="' + (oy + 60) + '" width="' + (W - 120) + '" height="' + (H - 80) + '" fill="#d6ecf5" stroke="#5b8aa6" stroke-width="3"/>';
    g += '<line x1="' + (ox + 60 + (W - 120) / 3) + '" y1="' + (oy + 60) + '" x2="' + (ox + 60 + (W - 120) / 3) + '" y2="' + (oy + H - 20) + '" stroke="#5b8aa6" stroke-width="3"/>';
    g += '<line x1="' + (ox + 60 + 2 * (W - 120) / 3) + '" y1="' + (oy + 60) + '" x2="' + (ox + 60 + 2 * (W - 120) / 3) + '" y2="' + (oy + H - 20) + '" stroke="#5b8aa6" stroke-width="3"/>';
    g += '<rect x="' + (ox - 20) + '" y="' + (oy + H) + '" width="' + (W + 40) + '" height="26" fill="#c9ced3" stroke="#4b5258" stroke-width="3"/>';
    g += txt(ox + W / 2, oy + H + 70, "Funderingsbalken · waterpas stellen", { anchor: "middle", fs: 30, w: 800 });
    // waterpas symbool
    g += '<rect x="' + (ox + W / 2 - 90) + '" y="' + (oy + H / 2 - 16) + '" width="180" height="32" rx="6" fill="#fff" stroke="#1b7a3d" stroke-width="4"/>';
    g += '<circle cx="' + (ox + W / 2) + '" cy="' + (oy + H / 2) + '" r="10" fill="#1b7a3d"/>';
    g += txt(ox + W / 2, oy + H / 2 - 30, "WATERPAS", { anchor: "middle", fs: 28, fill: "#1b7a3d", w: 900 });
    // HWA in holle kolom rechts
    g += '<line x1="' + (ox + W - 30) + '" y1="' + (oy + 50) + '" x2="' + (ox + W - 30) + '" y2="' + (oy + H - 4) + '" stroke="#1d4f8b" stroke-width="10" stroke-dasharray="18 10"/>';
    g += txt(ox + W + 20, oy + 150, "HWA-hoek", { fs: 30, fill: "#1d4f8b", w: 900 });
    g += txt(ox + W + 20, oy + 190, "instelbaar per woning", { fs: 26, fill: "#1d4f8b", w: 700 });
    g += txt(ox + W + 20, oy + 250, "EPDM-onderuitloop Ø80", { fs: 28, w: 800 });
    g += txt(ox + W + 20, oy + 288, "in de holle hoekkolom", { fs: 28, w: 800 });
    g += txt(ox + W + 20, oy + 350, "Aansluiting vlak tegen", { fs: 28, w: 800 });
    g += txt(ox + W + 20, oy + 388, "buitenzijde schuifpui", { fs: 28, w: 800 });
    g += dimH(ox, ox + W, oy + H + 120, "4000 mm", { fs: 40, below: true });
    g += txt(ox, oy - 40, "Vooraanzicht · samenbouwen op locatie · voorbeeld 4000 × 3000 mm", { fs: 30, fill: "#3d4a43" });
    return svgWrap("0 0 1400 860", g, "Samenbouwen op locatie");
  }

  function svgElektra() {
    var g = "";
    var ox = 90, oy = 120, W = 820, D = 600;
    g += '<rect x="' + ox + '" y="' + oy + '" width="' + W + '" height="' + D + '" fill="#fbfcfb" stroke="#1e3d2f" stroke-width="4"/>';
    g += '<rect x="' + ox + '" y="' + oy + '" width="' + W + '" height="30" fill="#d8c3a0" stroke="#7a5a2e" stroke-width="2"/>';
    g += txt(ox + W / 2, oy - 22, "Achterwand (dichte wand) · plattegrond plafond", { anchor: "middle", fs: 30, w: 800 });
    var cols = [0.20, 0.40, 0.60, 0.80];
    var rows = [0.30, 0.76];
    var tx = ox + W * 0.09;
    rows.forEach(function (ry) {
      var y = oy + D * ry;
      g += '<line x1="' + tx + '" y1="' + y + '" x2="' + (ox + W * cols[3]) + '" y2="' + y + '" stroke="#e07b00" stroke-width="6"/>';
      cols.forEach(function (cx) {
        var x = ox + W * cx;
        g += '<circle cx="' + x + '" cy="' + y + '" r="22" fill="#fff4c2" stroke="#b36b00" stroke-width="4"/>';
        g += '<circle cx="' + x + '" cy="' + y + '" r="8" fill="#f2b705"/>';
      });
    });
    g += '<line x1="' + tx + '" y1="' + (oy + 30) + '" x2="' + tx + '" y2="' + (oy + D * rows[1]) + '" stroke="#e07b00" stroke-width="6"/>';
    // schakelaar op achterwand links
    g += '<rect x="' + (tx - 20) + '" y="' + (oy + 3) + '" width="40" height="24" fill="#fff" stroke="#14201a" stroke-width="3"/>';
    g += txt(tx + 34, oy + D * 0.30 - 34, "Schakelaar (geen dimmer)", { fs: 24, w: 800 });
    // WCD
    [0.36, 0.78].forEach(function (fx, k) {
      var x = ox + W * fx;
      g += '<rect x="' + (x - 26) + '" y="' + (oy + 4) + '" width="52" height="22" rx="4" fill="#fff" stroke="#1d4f8b" stroke-width="3"/>';
      if (k === 1) g += txt(x, oy + 62, "Dubbele WCD", { anchor: "middle", fs: 24, fill: "#1d4f8b", w: 800 });
    });
    g += txt(ox + W * 0.36, oy + 62, "Dubbele WCD", { anchor: "middle", fs: 24, fill: "#1d4f8b", w: 800 });
    // hoofdvoeding
    g += '<rect x="' + (ox - 16) + '" y="' + (oy - 16) + '" width="32" height="32" fill="#b3261e"/>';
    g += txt(ox, oy + D + 48, "■ Hoofdvoeding · hoek instelbaar", { fs: 28, fill: "#b3261e", w: 800 });
    g += txt(ox + W / 2, oy + D * 0.53, "8 plafondspots · 230V doorgelust", { anchor: "middle", fs: 32, w: 800 });
    g += txt(ox + W / 2, oy + D + 88, "Oranje lijn: YMvK 3×1,5 mm² naar de spots, doorgelust", { anchor: "middle", fs: 28, fill: "#b36b00", w: 800 });

    var lx = 980;
    var items = [
      ["Groep", "Eén 16A-groep · geen terrasheater"],
      ["Verdeeldoos", "Attema AK1 IP65"],
      ["WCD", "Niko Hydro IP55 dubbel"],
      ["", "YMvK 3×2,5 mm²"],
      ["Schakelaar", "Gewone schakelaar · geen dimmer"],
      ["Spots", "EMhub klein rond wit 4W"],
      ["", "2700K IP44 · Ø61 mm"],
      ["", "zaagmaat Ø53 mm · incl. 230V-driver"],
      ["Spotkabel", "YMvK 3×1,5 mm² · doorgelust"]
    ];
    var y = 110;
    items.forEach(function (it) {
      if (it[0]) {
        g += txt(lx, y, it[0], { fs: 24, fill: "#3d4a43", w: 800 });
        y += 32;
      }
      g += txt(lx, y, it[1], { fs: 29, w: 800 });
      y += it[0] ? 44 : 40;
    });
    return svgWrap("0 0 1560 820", g, "Elektraschema plafondspots en wandcontactdozen");
  }

  /* ---------------- step 1 tables ---------------- */
  var GROEP_LABEL = {
    "Fundering": "Fundering",
    "HSB-Wanden": "Wanden (HSB)",
    "Kolommen": "Kolommen",
    "Bekleding": "Bekleding",
    "Plaatwerk": "Plaatwerk",
    "Schuifpuien": "Schuifpuien",
    "Dakconstructie": "Dakconstructie",
    "Boei": "Boei",
    "Dakpakket": "Dak / EPDM",
    "Zetwerk": "Zetwerk",
    "HWA": "Hemelwaterafvoer"
  };
  var GROEP_ORDER = ["Fundering", "HSB-Wanden", "Kolommen", "Bekleding", "Plaatwerk", "Schuifpuien", "Dakconstructie", "Boei", "Dakpakket", "Zetwerk", "HWA"];

  function rows() { return (window.ZAAGLIJSTEN && window.ZAAGLIJSTEN[state.order]) || []; }

  function overviewHtml() {
    var rs = rows();
    var by = {};
    rs.forEach(function (r) {
      var g = r[0];
      if (!by[g]) by[g] = { lines: 0, stuks: 0 };
      by[g].lines++;
      by[g].stuks += Number(r[5]) || 0;
    });
    var h = '<table><thead><tr><th>Onderdeel</th><th class="num">Regels</th><th class="num">Stuks</th></tr></thead><tbody>';
    GROEP_ORDER.forEach(function (g) {
      if (!by[g]) return;
      h += "<tr><td>" + esc(GROEP_LABEL[g] || g) + "</td><td class=\"num\">" + by[g].lines + "</td><td class=\"num\">" + by[g].stuks + "</td></tr>";
    });
    Object.keys(by).forEach(function (g) {
      if (GROEP_ORDER.indexOf(g) >= 0) return;
      h += "<tr><td>" + esc(g.replace(/\s*\(.*\)/, "")) + "</td><td class=\"num\">" + by[g].lines + "</td><td class=\"num\">" + by[g].stuks + "</td></tr>";
    });
    if (!Object.keys(by).some(function (g) { return /^Elektra/.test(g); })) h += '<tr class="grp"><td>Elektra</td><td class="num">—</td><td class="num">—</td></tr>';
    h += "</tbody></table>";
    return '<div class="overview-split">' + h + h + '</div><div class="overview-one">' + h + '</div><div class="overview-note">Elektra: één 16A-groep · plafondspots 230V · dubbele WCD · schakelaar (zie stap 7)</div>';
  }

  function zaagHtml() {
    var rs = rows();
    var key = state.order;
    var picked = state.zaag[key] || {};
    var h = '<table><thead><tr><th></th><th>Onderdeel</th><th>Vorm (op schaal)</th><th class="num">D×B</th><th class="num">Lengte</th><th class="num">Aantal</th></tr></thead><tbody>';
    var last = null;
    rs.forEach(function (r, i) {
      if (r[0] !== last) {
        h += '<tr class="grp"><td colspan="6">' + esc(GROEP_LABEL[r[0]] || r[0]) + "</td></tr>";
        last = r[0];
      }
      var on = !!picked[i];
      h += '<tr class="zaag-row' + (on ? " picked" : "") + '" data-zi="' + i + '">' +
        '<td><span class="tick">' + (on ? "✓" : "") + "</span></td>" +
        "<td>" + esc(r[1]) + "</td>" +
        "<td>" + vormSvg(r) + "</td>" +
        '<td class="num">' + nl(r[2]) + "×" + nl(r[3]) + "</td>" +
        '<td class="num">' + nl(r[4]) + "</td>" +
        '<td class="num">' + nl(r[5]) + "</td></tr>";
    });
    h += "</tbody></table>";
    return h;
  }

  function step1Draw() {
    var o = ORDERS[state.order];
    return '<div class="tables step1-tables">' +
      '<div class="step1-revit">' + revitSections() + '</div>' +
      '<div class="tbl-wrap overview-wrap"><div class="tbl-head"><span>Overzicht materialen</span><span>' + esc(o.label) + "</span></div><div class=\"tbl-scroll\">" + overviewHtml() + "</div></div>" +
      '<div class="tbl-wrap zaag-wrap"><div class="tbl-head"><span>Zaaglijst · tik om af te vinken</span><span>' + esc(o.note) + "</span></div>" + zaagTabHtml() + "</div>" +
            "</div>";
  }

  function revitSrc(key) {
    var pack = (window.REVIT_DRAWINGS && window.REVIT_DRAWINGS[state.order]) || {};
    return pack[key] || "";
  }
  function revitImg(key, alt) {
    return '<figure class="revit-fig"><img class="revit-zoom" src="' + revitSrc(key) + '" alt="' + esc(alt) + '" title="Tik om te vergroten"><figcaption>Direct uit Revit-export · tik om te vergroten</figcaption></figure>';
  }
  function openLightbox(src, alt) {
    var lb = $("revitLightbox");
    if (!lb || !src) return;
    $("revitLightboxImg").src = src;
    $("revitLightboxImg").alt = alt || "Revit-tekening";
    lb.hidden = false;
  }
  function closeLightbox() {
    var lb = $("revitLightbox");
    if (lb) lb.hidden = true;
  }
  function revitSections() {
    return '<div class="revit-sections">' +
      '<div class="revit-sec"><div class="revit-sec-title">Langsdoorsnede · breedte × hoogte</div>' + revitImg("doorsnedeLangs", "Langsdoorsnede uit Revit") + "</div>" +
      '<div class="revit-sec"><div class="revit-sec-title">Dwarsdoorsnede · diepte × hoogte</div>' + revitImg("doorsnedeDwars", "Dwarsdoorsnede uit Revit") + "</div>" +
      "</div>";
  }
  function dakVolgorde() {
    var subs = [
      ["1", "Balklaag h.o.h. 610 mm klaar", false],
      ["2", "Witte Okoumé-plafondplaat onderop", false],
      ["3", "DAK OMDRAAIEN", true],
      ["4", "OSB bovenop", false],
      ["5", "PIR + EPDM + daktrim 140 + 90°-boei-zetwerk", false]
    ];
    return '<ol class="dak-seq">' + subs.map(function (st) {
      return '<li class="' + (st[2] ? "turn" : "") + '"><span>' + st[0] + "</span>" + esc(st[1]) + "</li>";
    }).join("") + "</ol>";
  }

  var zaagTab = 0;
  function vormSvg(r) {
    var d = Number(r[2]) || 0;
    var b = Number(r[3]) || 0;
    var L = Number(r[4]) || 0;
    var sc = 28 / 380;
    var cw = Math.max(1.5, b * sc);
    var ch = Math.max(1.5, d * sc);
    var hollow = /koker/i.test(r[1] || "");
    var pad = 2;
    var boxW = Math.ceil(cw + pad * 2);
    var boxH = Math.max(22, Math.ceil(ch + pad * 2));
    var y = (boxH - ch) / 2;
    var inner = '<rect x="' + pad + '" y="' + y + '" width="' + cw + '" height="' + ch + '" fill="#ffffff" stroke="#111" stroke-width="1"/>';
    if (hollow) {
      var t = Math.max(0.8, 5 * sc);
      if (cw > t * 2 + 1 && ch > t * 2 + 1) {
        inner += '<rect x="' + (pad + t) + '" y="' + (y + t) + '" width="' + (cw - 2 * t) + '" height="' + (ch - 2 * t) + '" fill="#ffffff" stroke="#111" stroke-width="1"/>';
      }
    }
    var lenSc = 64 / 4000;
    var lw = Math.max(2, L * lenSc);
    var lh = Math.max(2.5, Math.min(12, Math.max(d, 8) * sc));
    var lenW = Math.ceil(lw + 4);
    var lenH = 22;
    var ly = (lenH - lh) / 2;
    return '<span class="vorm">' +
      '<svg class="vorm-dwars" width="' + boxW + '" height="' + boxH + '" viewBox="0 0 ' + boxW + " " + boxH + '" aria-hidden="true">' + inner + "</svg>" +
      '<svg class="vorm-langs" width="' + lenW + '" height="' + lenH + '" viewBox="0 0 ' + lenW + " " + lenH + '" aria-hidden="true">' +
      '<rect x="2" y="' + ly + '" width="' + lw + '" height="' + lh + '" fill="#ffffff" stroke="#111" stroke-width="1"/></svg>' +
      "</span>";
  }

  function zaagTabs() {
    var rs = rows();
    var by = {};
    rs.forEach(function (r, i) {
      if (!by[r[0]]) by[r[0]] = [];
      by[r[0]].push(i);
    });
    var tabs = [];
    function add(label, idxs) {
      if (!idxs || !idxs.length) return;
      if (idxs.length <= 5) { tabs.push({ label: label, idx: idxs }); return; }
      var parts = Math.ceil(idxs.length / 5);
      var size = Math.ceil(idxs.length / parts);
      for (var k = 0; k < parts; k++) {
        tabs.push({ label: label + " " + (k + 1), idx: idxs.slice(k * size, (k + 1) * size) });
      }
    }
    add("Bekleding", by["Bekleding"]);
    add("Boei", by["Boei"]);
    var dak = by["Dakconstructie"] || [];
    var balk = [], rest = [];
    dak.forEach(function (i) {
      if (/balk|randbalk/i.test(rs[i][1])) balk.push(i); else rest.push(i);
    });
    if (balk.length && rest.length) {
      add("Dak · balklaag", balk);
      add("Dak · overig", rest);
    } else add("Dakconstructie", dak);
    add("Wanden", by["HSB-Wanden"]);
    add("Fundering", by["Fundering"]);
    add("Kolommen", by["Kolommen"]);
    add("Schuifpuien", by["Schuifpuien"]);
    var zet = [].concat(by["Dakpakket"] || [], by["Plaatwerk"] || [], by["Zetwerk"] || [], by["HWA"] || []);
    add("Zetwerk & dak", zet);
    return tabs;
  }
  function tabDone(tab) {
    var picked = state.zaag[state.order] || {};
    return tab.idx.length > 0 && tab.idx.every(function (i) { return !!picked[i]; });
  }
  function zaagTabHtml() {
    var tabs = zaagTabs();
    if (zaagTab >= tabs.length) zaagTab = 0;
    if (zaagTab < 0) zaagTab = 0;
    var tab = tabs[zaagTab];
    var rs = rows();
    var picked = state.zaag[state.order] || {};
    var h = '<div class="zaag-tabs" role="tablist">';
    tabs.forEach(function (t, i) {
      h += '<button type="button" class="zaag-tab' + (i === zaagTab ? " current" : "") + (tabDone(t) ? " done" : "") + '" data-ztab="' + i + '" title="' + esc(t.label) + '">' +
        (tabDone(t) ? "✓" : "") + (i + 1) + "</button>";
    });
    h += "</div>";
    var two = false;
    h += '<div class="zaag-table' + (two ? " two" : "") + '" id="zaagScroll">';
    function table(idxs) {
      var t = '<table><thead><tr><th></th><th>Onderdeel</th><th>Vorm (op schaal)</th><th class="num">D×B</th><th class="num">Lengte</th><th class="num">Aantal</th></tr></thead><tbody>';
      idxs.forEach(function (i) {
        var r = rs[i];
        var on = !!picked[i];
        t += '<tr class="zaag-row' + (on ? " picked" : "") + '" data-zi="' + i + '">' +
          '<td><span class="tick">' + (on ? "✓" : "") + "</span></td>" +
          "<td>" + esc(r[1]) + "</td>" +
          "<td>" + vormSvg(r) + "</td>" +
          '<td class="num">' + nl(r[2]) + "×" + nl(r[3]) + "</td>" +
          '<td class="num">' + nl(r[4]) + "</td>" +
          '<td class="num">' + nl(r[5]) + "</td></tr>";
      });
      return t + "</tbody></table>";
    }
    if (two) {
      var mid = Math.ceil(tab.idx.length / 2);
      h += table(tab.idx.slice(0, mid)) + table(tab.idx.slice(mid));
    } else h += table(tab.idx);
    h += "</div>";
    h += '<div class="zaag-nav">' +
      '<button type="button" class="zaag-prev" data-zmove="-1"' + (zaagTab === 0 ? " disabled" : "") + ">← Vorige</button>" +
      "<span>" + esc(tab.label) + " · " + (zaagTab + 1) + " / " + tabs.length + "</span>" +
      '<button type="button" class="zaag-next" data-zmove="1"' + (zaagTab === tabs.length - 1 ? " disabled" : "") + ">Volgende zaaggroep →</button>" +
      "</div>";
    return h;
  }

  function drawingFor(n) {
    if (n === 1) return step1Draw();
    if (n === 2) return revitImg("fundering", "Funderingsplan uit Revit");
    if (n === 3) return revitImg("wanden", "HSB-wand uit Revit");
    if (n === 4) return '<div class="revit-pair">' + revitImg("schuifpui", "Voorgevel schuifpui uit Revit") + revitImg("schuifpuiDetail", "Doorsnede schuifpui onderrail uit Revit") + "</div>";
    if (n === 5) return '<div class="revit-dak">' + revitImg("dak", "Dakconstructie uit Revit") + dakVolgorde() + "</div>";
    if (n === 6) return revitImg("samenbouwen", "Voorgevel samenbouwen uit Revit");
    return revitImg("elektra", "Elektratekening uit Revit");
  }

  function qrCard(n) {
    var svg = (window.QR_SVG && window.QR_SVG[n]) || "";
    var linked = VIDEO_LINKS[n];
    var sub = linked ? "Scan voor de video-instructie van deze stap" : "Video-instructie (koppelbaar per stap)";
    return '<div class="qr-card">' + svg +
      '<div class="qr-txt"><span class="qr-opt">Optie: QR-code video-instructie</span>' +
      '<span class="qr-sub">' + esc(sub) + " · Stap " + n + " · " + esc(STEPS[n - 1].short) + "</span></div></div>";
  }

  /* ---------------- render ---------------- */
  var $ = function (id) { return document.getElementById(id); };

  function doneCount() {
    var c = 0;
    for (var i = 1; i <= 7; i++) if (state.done[i]) c++;
    return c;
  }

  function renderTimeline() {
    var h = "";
    STEPS.forEach(function (s) {
      var cls = "tl-step" + (s.n === state.step ? " current" : "") + (state.done[s.n] ? " done" : "");
      h += '<button type="button" class="' + cls + '" data-step="' + s.n + '" aria-current="' + (s.n === state.step ? "step" : "false") + '">' +
        '<span class="num">' + (state.done[s.n] ? "✓" : s.n) + "</span>" +
        '<span class="lbl">' + esc(s.short) + "</span></button>";
    });
    $("timeline").innerHTML = h;
  }

  function stepCutGroups(step) {
    if (step === 2) return ["Fundering"];
    if (step === 3) return ["HSB-Wanden", "Bekleding"];
    if (step === 4) return ["Schuifpuien"];
    if (step === 5) return ["Dakconstructie", "Dakpakket", "Boei"];
    if (step === 6) return ["Kolommen", "Zetwerk", "HWA"];
    return [];
  }
  function stepCutsHtml(step) {
    if (step === 1) return '<div class="tbl-wrap overview-wrap side-overview"><div class="tbl-head"><span>Overzicht materialen</span></div><div class="tbl-scroll">' + overviewHtml() + "</div></div>";
    if (step === 7) {
      return '<div class="cut-list"><div class="cut-title">Elektra voor deze stap</div><ul>' +
        "<li>Eén 16A-groep · geen terrasheater</li>" +
        "<li>Attema AK1 IP65 verdeeldoos</li>" +
        "<li>Niko Hydro IP55 dubbele WCD · YMvK 3×2,5 mm²</li>" +
        "<li>Gewone schakelaar · geen dimmer</li>" +
        "<li>EMhub klein rond wit 4W 2700K IP44 · Ø61 mm · zaagmaat Ø53 mm</li>" +
        "<li>YMvK 3×1,5 mm² · spots doorgelust</li>" +
        "</ul></div>" + photoCardHtml();
    }
    var groups = stepCutGroups(step);
    var rs = rows().filter(function (r) { return groups.indexOf(r[0]) >= 0; });
    var h = '<div class="cut-list"><div class="cut-title">Zaagmaten & aantallen · ' + esc(ORDERS[state.order].label) + "</div>";
    function cutTable(list) {
      var t = '<table><thead><tr><th>Onderdeel</th><th class="num">D×B</th><th class="num">Lengte</th><th class="num">Aantal</th></tr></thead><tbody>';
      list.forEach(function (r) {
        t += "<tr><td>" + esc(r[1]) + '</td><td class="num">' + nl(r[2]) + "×" + nl(r[3]) + '</td><td class="num">' + nl(r[4]) + '</td><td class="num">' + nl(r[5]) + "</td></tr>";
      });
      return t + "</tbody></table>";
    }
    if (rs.length > 10 && window.innerWidth > 1180) {
      var mid = Math.ceil(rs.length / 2);
      h += '<div class="cut-cols">' + cutTable(rs.slice(0, mid)) + cutTable(rs.slice(mid)) + "</div></div>";
    } else h += cutTable(rs) + "</div>";
    if (step === 6) h += '<div class="badge-open">HWA-hoek: instelbaar per woning</div>';
    return h;
  }
  function renderSide() {
    var s = STEPS[state.step - 1];
    var h = '<div class="stepno">Stap ' + s.n + " van 7</div><h1>" + esc(s.title) + "</h1>";
    h += stepCutsHtml(state.step);
    if (state.step === 7) h += '<div class="badge-open">Open punt Niels: evt. plug-and-play systeem</div>';
    h += qrCard(state.step);
    $("sidePane").innerHTML = h;
  }

  function renderDraw() {
    var s = STEPS[state.step - 1];
    var sub = state.step === 1 ? ORDERS[state.order].note : "Direct uit Revit-export · " + ORDERS[state.order].label;
    $("drawPane").classList.toggle("step1", state.step === 1);
    var stage = document.querySelector(".stage"); if (stage) stage.classList.toggle("step1-stage", state.step === 1);
    $("drawPane").innerHTML = '<div class="draw-title"><h2>' + esc(s.title) + '</h2><span class="sub">' + esc(sub) + '</span></div><div class="draw-body">' + drawingFor(state.step) + "</div>" +
      "";
    if (state.step === 7) renderPhotos();
  }

  function renderBottom() {
    $("btnPrev").disabled = state.step === 1;
    $("btnNext").disabled = state.step === 7;
    var b = $("btnDone");
    if (state.done[state.step]) {
      b.textContent = "Afronden ongedaan maken";
      b.classList.add("undo");
    } else {
      b.textContent = "Stap afronden ✓";
      b.classList.remove("undo");
    }
  }

  function renderProgress() {
    var c = doneCount();
    $("progressText").textContent = c + " / 7 stappen afgerond";
    $("progressFill").style.width = (c / 7 * 100) + "%";
  }

  function render() {
    document.body.classList.toggle("tv", state.tv);
    $("btnTv").setAttribute("aria-pressed", state.tv ? "true" : "false");
    $("orderSel").value = state.order;
    renderTimeline();
    renderDraw();
    renderSide();
    renderBottom();
    renderProgress();
    if (location.hash !== "#stap-" + state.step) {
      try { history.replaceState(null, "", "#stap-" + state.step); } catch (e) {}
    }
  }

  function go(n) {
    state.step = Math.min(7, Math.max(1, n));
    save();
    render();
  }

  function nextOpen(from) {
    for (var i = from + 1; i <= 7; i++) if (!state.done[i]) return i;
    for (var j = 1; j < from; j++) if (!state.done[j]) return j;
    return Math.min(7, from + 1);
  }

  /* ---------------- events ---------------- */
  $("timeline").addEventListener("click", function (e) {
    var b = e.target.closest("[data-step]");
    if (b) go(parseInt(b.getAttribute("data-step"), 10));
  });
  $("btnPrev").addEventListener("click", function () { go(state.step - 1); });
  $("btnNext").addEventListener("click", function () { go(state.step + 1); });
  $("btnDone").addEventListener("click", function () {
    if (state.done[state.step]) {
      delete state.done[state.step];
      save();
      render();
    } else {
      state.done[state.step] = true;
      var nxt = nextOpen(state.step);
      state.step = nxt;
      save();
      render();
    }
  });
  $("sidePane").addEventListener("click", function (e) {
    var b = e.target.closest("[data-ci]");
    if (!b) return;
    var i = b.getAttribute("data-ci");
    if (!state.checks[state.step]) state.checks[state.step] = {};
    if (state.checks[state.step][i]) delete state.checks[state.step][i];
    else state.checks[state.step][i] = true;
    save();
    renderSide();
  });
  $("drawPane").addEventListener("click", function (e) {
    var zi = e.target.closest("img.revit-zoom");
    if (zi) { openLightbox(zi.getAttribute("src"), zi.getAttribute("alt")); return; }
    var tb = e.target.closest("[data-ztab]");
    if (tb) { zaagTab = parseInt(tb.getAttribute("data-ztab"), 10) || 0; renderDraw(); return; }
    var mv = e.target.closest("[data-zmove]");
    if (mv) { zaagTab += parseInt(mv.getAttribute("data-zmove"), 10) || 0; renderDraw(); return; }
    if (e.target.closest("[data-pid]") || e.target.closest("[data-zone]") || e.target.closest("[data-blad]") || e.target.closest("[data-zpag]")) return;
    var tr = e.target.closest("[data-zi]");
    if (!tr) return;
    var i = tr.getAttribute("data-zi");
    if (!state.zaag[state.order]) state.zaag[state.order] = {};
    if (state.zaag[state.order][i]) delete state.zaag[state.order][i];
    else state.zaag[state.order][i] = true;
    save();
    var sc = $("zaagScroll");
    var top = sc ? sc.scrollTop : 0;
    renderDraw();
    sc = $("zaagScroll");
    if (sc) sc.scrollTop = top;
  });
  $("orderSel").addEventListener("change", function () {
    state.order = ORDERS[this.value] ? this.value : "4000x3000";
    save();
    render();
  });
  $("btnTv").addEventListener("click", function () {
    state.tv = !state.tv;
    save();
    render();
  });
  $("btnReset").addEventListener("click", function () {
    if (!confirm("Alle vinkjes, afgeronde stappen, paklijst en opleverfoto's wissen?")) return;
    photoClear().then(function () { renderPhotos(); });
    state = { step: 1, done: {}, checks: {}, zaag: {}, pak: {}, niels: null, order: state.order, tv: false, mode: state.mode, theme: state.theme, stukken: {}, verplicht: {}, blad: {}, sel: null, zt: 0, zpag: 0, oplev: state.oplev || {}, oplTab: state.oplTab, oplev: {} };
    save();
    render();
  });


  $("btnNiels").addEventListener("click", openNiels);
  $("btnNielsClose").addEventListener("click", closeNiels);
  $("nielsModal").addEventListener("click", function (e) {
    if (e.target === $("nielsModal")) { closeNiels(); return; }
    var gids = e.target.closest("[data-open-gids]");
    if (gids) {
      var gid = gids.getAttribute("data-open-gids");
      if (gid === "vbBesteld") state.order = "5000x3500";
      if (gid === "vbOpgeleverd") state.order = "4000x3000";
      state.step = 1;
      save();
      closeNiels();
      render();
      return;
    }
    var st = e.target.closest("[data-niels-field]");
    if (st) {
      var ns = nielsState();
      var id = st.getAttribute("data-niels-id");
      var field = st.getAttribute("data-niels-field");
      ns.orders[id][field] = !ns.orders[id][field];
      ns.sel = id;
      save();
      openNiels();
      return;
    }
    var row = e.target.closest("[data-niels-sel]");
    if (row && !e.target.closest("input")) {
      nielsState().sel = row.getAttribute("data-niels-sel");
      save();
      openNiels();
    }
  });
  $("nielsModal").addEventListener("change", function (e) {
    var inp = e.target.closest("[data-niels-date]");
    if (!inp) return;
    var ns = nielsState();
    var id = inp.getAttribute("data-niels-date");
    ns.orders[id].datum = inp.value || "";
    ns.sel = id;
    save();
    openNiels();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("nielsModal").hidden) closeNiels();
    if (e.key === "Escape") closeLightbox();
  });

  $("revitLightbox").addEventListener("click", closeLightbox);
  $("btnPak").addEventListener("click", openPak);
  $("btnPakClose").addEventListener("click", closePak);
  $("pakModal").addEventListener("click", function (e) {
    if (e.target === $("pakModal")) closePak();
    var b = e.target.closest("[data-pak]");
    if (!b) return;
    var id = pakKey(b.getAttribute("data-pak"));
    if (state.pak[id]) delete state.pak[id];
    else state.pak[id] = true;
    save();
    renderPak();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("pakModal").hidden) closePak();
  });
  document.addEventListener("change", function (e) {
    if (e.target.id !== "photoInput") return;
    var files = Array.prototype.slice.call(e.target.files || []);
    var chain = Promise.resolve();
    files.forEach(function (f) {
      if (f && /^image\//.test(f.type)) chain = chain.then(function () { return photoAdd(f); });
    });
    chain.then(function () { renderPhotos(); });
    e.target.value = "";
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-photo]");
    if (!b) return;
    photoDelete(Number(b.getAttribute("data-photo"))).then(function () { renderPhotos(); });
  });

  $("btnPrint").addEventListener("click", function () {
    buildPrint();
    window.print();
  });
  window.addEventListener("hashchange", function () {
    var h = /^#stap-([1-7])$/.exec(location.hash || "");
    if (h) { state.step = parseInt(h[1], 10); save(); render(); }
  });

  /* ---------------- print booklet ---------------- */
  function printChecks(s) {
    return '<ul class="p-checks">' + s.checks.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul>";
  }
  function printFoot(n) {
    var svg = (window.QR_SVG && window.QR_SVG[n]) || "";
    var linked = VIDEO_LINKS[n];
    return '<div class="p-foot">' + svg + '<div class="t"><strong>Optie: QR-code video-instructie</strong>' +
      (linked ? "Scan voor de video-instructie van stap " + n : "Video-instructie (koppelbaar per stap) · stap " + n) +
      "<br>Tuinoverkapping Twente · Werkplaats- &amp; Montagegids</div></div>";
  }
  function head(stepLabel, n) {
    var svg = (window.QR_SVG && window.QR_SVG[n || 1]) || "";
    return '<div class="p-head"><div><span class="p-brand">Tuinoverkapping Twente</span><br><span class="p-step">' + esc(stepLabel) + '</span></div>' +
      '<div class="p-qr">' + svg + '<div class="t"><strong>Optie: QR-code video-instructie</strong>Video-instructie (koppelbaar per stap)<br>Stap ' + (n || 1) + ' · ' + esc(STEPS[(n || 1) - 1].short) + '</div></div></div>';
  }
  /* Zet de kop (met QR-code) in een tabelkop, zodat hij op elke vervolgpagina terugkomt. */
  function repeatHead(html) {
    var m = /^(<div class="p-head">[\s\S]*?<\/div><\/div><\/div>)([\s\S]*)$/.exec(html);
    if (!m) return html;
    return '<table class="p-sheet"><thead><tr><td>' + m[1] + '</td></tr></thead><tbody><tr><td>' + m[2] + '</td></tr></tbody></table>';
  }
  function buildPrint() {
    var o = ORDERS[state.order];
    var h = "";
    // voorblad + overzicht
    h += '<section class="sheet">' + head("A4-boekje", 1) + "<h1>Werkplaats- &amp; Montagegids</h1>" +
      "<p><strong>" + esc(o.note) + "</strong></p><h2>Overzicht materialen</h2>" + overviewHtml() +
      "<h2>Productievolgorde</h2><ol>" + STEPS.map(function (s) { return "<li>" + esc(s.title) + "</li>"; }).join("") + "</ol>" +
      "</section>";
    // paklijst bus
    h += '<section class="sheet">' + head("Paklijst bus · vóór vertrek", 1) + "<h1>Paklijst bus</h1><p>" + esc(o.note) + " · " + pakCounts().on + " / " + pakCounts().total + " ingeladen</p><div class='pak-print'>" + pakListHtml(true) + "</div></section>";
    h += '<section class="sheet land">' + head("Stap 1 · Doorsneden", 1) + "<h1>Langs- en dwarsdoorsnede</h1><p>" + esc(o.note) + " · Direct uit Revit-export</p>" + revitSections() + "</section>";
    // zaaglijst
    h += '<section class="sheet">' + head("Stap 1 · Zaaglijst", 1) + "<h1>Zaaglijst</h1><p>" + esc(o.note) + " · maten in mm</p>" +
      zaagHtml().replace(/<span class="tick">✓?<\/span>/g, "☐") + "</section>";
    STEPS.forEach(function (s) {
      if (s.n === 1) return;
      var land = (s.n === 3 || s.n === 5 || s.n === 2);
      h += '<section class="sheet' + (land ? " land" : "") + '">' + head("Stap " + s.n + " van 7", s.n) +
        "<h1>" + esc(s.title) + "</h1>" +
        '<div class="p-fig">' + drawingFor(s.n) + "</div>" +
        stepCutsHtml(s.n);
      if (s.n === 7) h += '<p class="callout">Open punt Niels: evt. plug-and-play systeem</p>';
      if (s.n === 5) h += '<p class="callout">Stap 3: DAK OMDRAAIEN</p>';
      h += "</section>";
    });
    h = h.replace(/<section class="sheet( land)?">([\s\S]*?)<\/section>/g, function (_, land, inner) {
      return '<section class="sheet' + (land || "") + '">' + repeatHead(inner) + "</section>";
    });
    $("printBook").innerHTML = h;
  }


  /* ---------------- paklijst voor de bus ---------------- */
  function sumAantal(pred) {
    return rows().filter(pred).reduce(function (a, r) { return a + (Number(r[5]) || 0); }, 0);
  }
  function pakGroups() {
    var piles = rows().filter(function (r) { return r[0] === "Fundering" && /Schroef/i.test(r[1]); });
    var pileItems = piles.map(function (r, i) {
      var len = Math.round(Number(r[4]) || 0);
      var n = Number(r[5]) || 0;
      return { id: "paal-" + i, qty: n + "×", label: "Schroefpaal " + len + " mm, flens Ø145, M24" };
    });
    pileItems.push({ id: "bouten", qty: "", label: "Bevestigingsbouten en moeren M24" });
    pileItems.push({ id: "stel", qty: "", label: "Stelplaten / verlengstukken" });
    pileItems.push({ id: "sleutel", qty: "", label: "Indraaisleutel / slagmoersleutel" });

    function beamItems() {
      return rows().filter(function (r) { return r[0] === "Fundering" && !/Schroef/i.test(r[1]); }).map(function (r, i) {
        var n = Number(r[5]) || 0;
        var len = Math.round(Number(r[4]) || 0);
        return { id: "balk-" + i, qty: n + "×", label: r[1] + " · " + len + " mm" };
      });
    }
    function groupCount(name, label, id) {
      var n = sumAantal(function (r) { return r[0] === name; });
      return { id: id, qty: n ? n + "×" : "", label: label };
    }
    var glas = sumAantal(function (r) { return /Schuifpui Glas/i.test(r[1]); });
    var boven = sumAantal(function (r) { return /Bovengeleider/i.test(r[1]); });
    var onder = sumAantal(function (r) { return /Looprail/i.test(r[1]); });
    var zij = sumAantal(function (r) { return /Zijgeleider/i.test(r[1]); });
    var borstel = sumAantal(function (r) { return /borstel/i.test(r[1]); });
    var eind = sumAantal(function (r) { return /Eindkapje/i.test(r[1]); });
    var meen = sumAantal(function (r) { return /Meenemer/i.test(r[1]); });
    var trim = sumAantal(function (r) { return /Daktrim/i.test(r[1]); });
    var boei = sumAantal(function (r) { return /Boei-zetwerk/i.test(r[1]); });
    var uitloop = sumAantal(function (r) { return /onderuitloop/i.test(r[1]); });

    return [
      { title: "Schroefpalen + toebehoren", prominent: true, items: pileItems },
      { title: "Aluminium funderingsbalken 60×110×5 mm", items: beamItems() },
      { title: "Wandpakket & gevelbekleding", items: [
        groupCount("HSB-Wanden", "HSB-wandpakket", "hsb"),
        groupCount("Kolommen", "Kolommen", "kolom"),
        groupCount("Bekleding", "Gevelbekleding", "bekleding"),
        groupCount("Plaatwerk", "Plaatwerk", "plaat")
      ] },
      { title: "Deponti Fiano schuifpui", items: [
        { id: "glas", qty: glas ? glas + "×" : "", label: "Glaspanelen 10 mm gehard glas" },
        { id: "boven", qty: boven ? boven + "×" : "", label: "Bovengeleider 60 mm" },
        { id: "onder", qty: onder ? onder + "×" : "", label: "Onderrail 25 mm" },
        { id: "zij", qty: zij ? zij + "×" : "", label: "Zij-U-profielen" },
        { id: "borstel", qty: borstel ? borstel + "×" : "", label: "Borstels" },
        { id: "eind", qty: eind ? eind + "×" : "", label: "Eindkapjes" },
        { id: "meen", qty: meen ? meen + "×" : "", label: "Meenemers" }
      ] },
      { title: "Dak / EPDM / zetwerk", items: [
        groupCount("Dakpakket", "Dakpakket: OSB, PIR, EPDM en plafondplaat", "dakpakket"),
        groupCount("Dakconstructie", "Dakconstructie (balken en latten)", "dakcon"),
        { id: "trim", qty: trim ? trim + "×" : "", label: "Daktrim 140 mm" },
        { id: "boeizet", qty: boei ? boei + "×" : "", label: "90°-boei-zetwerk" },
        groupCount("Boei", "Boeidelen", "boei"),
        { id: "hwa", qty: uitloop ? uitloop + "×" : "", label: "HWA Ø80 onderuitloop" }
      ] },
      { title: "Elektra", items: [
        { id: "set16", qty: "1×", label: "Elektramat 16A-set" },
        { id: "spots", qty: "", label: "EMhub 401336945 spots" },
        { id: "ymvk", qty: "", label: "YMvK-kabels 3×2,5 mm² en 3×1,5 mm²" },
        { id: "ak1", qty: "1×", label: "Attema AK1 IP65 verdeeldoos" },
        { id: "niko", qty: "", label: "Niko Hydro IP55 dubbele WCD + schakelaar" }
      ] }
    ];
  }
  function pakKey(id) { return state.order + ":" + id; }
  function pakCounts() {
    var total = 0, on = 0;
    pakGroups().forEach(function (g) {
      g.items.forEach(function (it) {
        total++;
        if (state.pak[pakKey(it.id)]) on++;
      });
    });
    return { on: on, total: total };
  }
  function pakListHtml(forPrint) {
    var picked = state.pak || {};
    var h = "";
    pakGroups().forEach(function (g) {
      h += '<section class="pak-group' + (g.prominent ? " prominent" : "") + '"><h3>' + esc(g.title) + "</h3><ul>";
      g.items.forEach(function (it) {
        var on = !!picked[pakKey(it.id)];
        if (forPrint) {
          h += '<li class="pak-row' + (on ? " on" : "") + '"><span class="tick">' + (on ? "☑" : "☐") + '</span><span class="qty">' + esc(it.qty) + '</span><span>' + esc(it.label) + '</span></li>';
        } else {
          h += '<li><button type="button" class="pak-row' + (on ? " on" : "") + '" data-pak="' + esc(it.id) + '"><span class="box">' + (on ? "✓" : "") + '</span><span class="qty">' + esc(it.qty) + "</span><span>" + esc(it.label) + "</span></button></li>";
        }
      });
      h += "</ul></section>";
    });
    return h;
  }
  function renderPak() {
    var c = pakCounts();
    $("pakCount").textContent = c.on + " / " + c.total + " ingeladen";
    $("pakBody").innerHTML = pakListHtml(false);
    $("pakOrder").textContent = ORDERS[state.order].note;
  }
  function openPak() {
    renderPak();
    $("pakModal").hidden = false;
    $("btnPak").setAttribute("aria-expanded", "true");
  }
  function closePak() {
    $("pakModal").hidden = true;
    $("btnPak").setAttribute("aria-expanded", "false");
  }

  /* ---------------- opleverfoto's (IndexedDB, blijft op dit apparaat) ---------------- */
  var photoUrls = [];
  function photoCardHtml() {
    return '<div class="photo-card" id="photoCard">' +
      '<div class="photo-head">' +
      '<strong>Optioneel: opleverfoto\'s maken (dossier Niels)</strong>' +
      '<span class="photo-count" id="photoCount">0 foto\'s</span></div>' +
      '<div class="photo-actions">' +
      '<label class="photo-btn">Foto maken of kiezen<input id="photoInput" type="file" accept="image/*" capture="environment" multiple></label>' +
      '</div><div class="photo-thumbs" id="photoThumbs"></div></div>';
  }
  function openPhotoDb() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open("tt-werkplaats-fotos", 1);
      req.onupgradeneeded = function () { req.result.createObjectStore("fotos", { keyPath: "id", autoIncrement: true }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function photoAll() {
    return openPhotoDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("fotos", "readonly");
        var req = tx.objectStore("fotos").getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }
  function photoAdd(file) {
    return openPhotoDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("fotos", "readwrite");
        tx.objectStore("fotos").add({ blob: file, name: file.name || "foto", at: Date.now() });
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function photoDelete(id) {
    return openPhotoDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("fotos", "readwrite");
        tx.objectStore("fotos").delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }
  function photoClear() {
    return openPhotoDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction("fotos", "readwrite");
        tx.objectStore("fotos").clear();
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    }).catch(function () {});
  }
  function renderPhotos() {
    var box = $("photoThumbs");
    if (!box) return;
    photoAll().then(function (items) {
      photoUrls.forEach(function (u) { URL.revokeObjectURL(u); });
      photoUrls = [];
      var count = $("photoCount");
      if (count) count.textContent = items.length + (items.length === 1 ? " foto" : " foto's");
      box.innerHTML = items.map(function (it) {
        var url = URL.createObjectURL(it.blob);
        photoUrls.push(url);
        return '<figure class="thumb"><img src="' + url + '" alt="Opleverfoto"><button type="button" class="thumb-del" data-photo="' + it.id + '" aria-label="Foto verwijderen">×</button></figure>';
      }).join("");
    }).catch(function () {});
  }


  /* ---------------- Overzicht Niels ---------------- */
  function defaultNiels() {
    return {
      sel: "actief",
      orders: {
        actief: { besteld: false, binnen: false, opgeleverd: false, datum: "" },
        vbBesteld: { besteld: true, binnen: false, opgeleverd: false, datum: "" },
        vbOpgeleverd: { besteld: true, binnen: true, opgeleverd: true, datum: "2026-11-12" }
      }
    };
  }
  function nielsState() {
    if (!state.niels || !state.niels.orders) state.niels = defaultNiels();
    var d = defaultNiels();
    Object.keys(d.orders).forEach(function (k) {
      if (!state.niels.orders[k]) state.niels.orders[k] = d.orders[k];
    });
    if (!state.niels.sel) state.niels.sel = "actief";
    return state.niels;
  }
  function bouwstapLive() {
    var c = doneCount();
    if (c === 0) return "Nog niet gestart · 0 / 7";
    if (c === 7) return "Alle 7 stappen afgerond";
    var next = 1;
    for (var i = 1; i <= 7; i++) if (!state.done[i]) { next = i; break; }
    return c + " / 7 afgerond · nu stap " + next + " " + STEPS[next - 1].short;
  }
  function statusBtn(id, field, on, label) {
    return '<button type="button" class="st-btn' + (on ? " on" : "") + '" data-niels-id="' + id + '" data-niels-field="' + field + '" aria-pressed="' + (on ? "true" : "false") + '">' +
      (on ? "✓ " : "") + label + "</button>";
  }
  function dateCell(id, datum) {
    return '<label class="date-cell"><span class="date-empty">' + (datum ? "" : "Nog in te plannen") + '</span>' +
      '<input type="date" data-niels-date="' + id + '" value="' + esc(datum || "") + '" aria-label="Planningsdatum"></label>';
  }
  function renderNiels(photoCount) {
    var ns = nielsState();
    var activeLabel = ORDERS[state.order].label;
    var rows = [
      { id: "actief", title: activeLabel, note: "Actieve opdracht", voorbeeld: false },
      { id: "vbBesteld", title: "Voorbeeldopdracht A · 5000 × 3500 mm", note: "Voorbeelddata · besteld", voorbeeld: true },
      { id: "vbOpgeleverd", title: "Voorbeeldopdracht B · 4000 × 3000 mm", note: "Voorbeelddata · opgeleverd", voorbeeld: true }
    ];
    var h = '<table class="niels-table"><thead><tr>' +
      "<th>Opdracht</th><th>Planningsdatum</th><th>Besteld</th><th>Binnen</th><th>Bouwstap (live)</th><th>Opgeleverd</th>" +
      "</tr></thead><tbody>";
    rows.forEach(function (row) {
      var o = ns.orders[row.id];
      var sel = ns.sel === row.id ? " selected" : "";
      var bouw = row.id === "actief"
        ? esc(bouwstapLive()) + '<br><span class="muted">' + (photoCount || 0) + ((photoCount || 0) === 1 ? " opleverfoto" : " opleverfoto's") + "</span>"
        : (row.id === "vbOpgeleverd" ? "Voorbeelddata · 7 / 7" : "Voorbeelddata · nog niet gestart");
      h += '<tr class="niels-row' + sel + (row.voorbeeld ? " voorbeeld" : "") + '" data-niels-sel="' + row.id + '">' +
        '<td><button type="button" class="order-pick" data-niels-sel="' + row.id + '"><strong>' + esc(row.title) + "</strong><span>" + esc(row.note) + '</span></button><button type="button" class="open-gids" data-open-gids="' + row.id + '">Open werkplaatsgids</button></td>' +
        "<td>" + dateCell(row.id, o.datum) + "</td>" +
        "<td>" + statusBtn(row.id, "besteld", o.besteld, "Besteld") + "</td>" +
        "<td>" + statusBtn(row.id, "binnen", o.binnen, "Binnen") + "</td>" +
        '<td class="bouw">' + bouw + "</td>" +
        "<td>" + statusBtn(row.id, "opgeleverd", o.opgeleverd, "Opgeleverd") + "</td>" +
        "</tr>";
    });
    h += "</tbody></table>";
    $("nielsList").innerHTML = h;
    renderNielsDetail(photoCount || 0);
  }
  function renderNielsDetail(photoCount) {
    var ns = nielsState();
    var id = ns.sel;
    var details = {
      actief: {
        titel: ORDERS[state.order].label,
        naam: "Voorbeeldklant Jansen",
        tel: "06 0000 0001",
        adres: "Voorbeeldstraat 1, 7500 AA Voorbeeldplaats",
        opties: ["HWA-hoek linksachter", "Hoofdvoeding rechtsachter", "Extra dubbele WCD"],
        fotos: photoCount
      },
      vbBesteld: {
        titel: "Voorbeeldopdracht A",
        naam: "Voorbeeldklant De Vries",
        tel: "06 0000 0002",
        adres: "Voorbeeldweg 8, 7600 BB Voorbeeldplaats",
        opties: ["HWA-hoek rechtsachter", "Hoofdvoeding linksachter"],
        fotos: 0
      },
      vbOpgeleverd: {
        titel: "Voorbeeldopdracht B",
        naam: "Voorbeeldklant Bakker",
        tel: "06 0000 0003",
        adres: "Voorbeeldlaan 12, 7700 CC Voorbeeldplaats",
        opties: ["HWA-hoek linksachter", "Extra dubbele WCD"],
        fotos: 0
      }
    };
    var d = details[id] || details.actief;
    var html = '<div class="detail-visual"><div class="detail-tag">Voorbeelddata</div>' +
      "<h3>" + esc(d.titel) + "</h3>" +
      '<img class="detail-render" src="data:image/jpeg;base64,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" alt="Configurator-render van de overkapping">' +
      '<button type="button" class="open-gids detail-gids" data-open-gids="' + id + '">Open werkplaatsgids</button></div>' +
      '<div class="detail-klant"><h4>Klantgegevens</h4>' +
      "<p><strong>Naam:</strong> " + esc(d.naam) + "<br><strong>Telefoon:</strong> " + esc(d.tel) + "<br><strong>Adres:</strong> " + esc(d.adres) + "</p>" +
      "<h4>Extra opties (follow-up Niels)</h4><ul>" + d.opties.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" +
      '<div class="detail-open"><h4>Open punten voor Niels</h4><ul class="open-list">' +
      "<li>Plug-and-play elektra (insteken) vs. standaard Elektramat YMvK-bekabeling</li>" +
      "<li>Definitieve plafondspot (nu standaard Elektramat EMhub 4W IP44 art. 401336945)</li>" +
      "</ul>" +
      (id === "actief" ? '<p class="muted">Opleverfoto\'s: ' + photoCount + "</p>" : "") +
      "</div>";
    $("nielsDetail").innerHTML = html;
  }
  function openNiels() {
    photoAll().then(function (items) { renderNiels(items.length); }).catch(function () { renderNiels(0); });
    $("nielsModal").hidden = false;
    $("btnNiels").setAttribute("aria-expanded", "true");
  }
  function closeNiels() {
    $("nielsModal").hidden = true;
    $("btnNiels").setAttribute("aria-expanded", "false");
  }


  /* ================= B1–B6 · rev8c uitbreiding ================= */
  var META = window.ORDER_META || { revisie: "rev8c", datum: "27-12-2026", orders: {}, bladen: [], pdf: {} };
  var ORDER_CODE = { "4000x3000": "TT-2026-4X3-REV8C", "5000x3500": "TT-5000x3500" };
  var STEP_BLAD = { 1: "W-02", 2: "W-03", 3: "W-08", 4: "W-09", 5: "W-04", 6: "W-10", 7: "E-01" };

  function isRev8c() { return state.order === "4000x3000"; }
  function orderCode() { return ORDER_CODE[state.order] || state.order; }
  function revTekst() {
    if (isRev8c()) return (META.revisie || "rev8c") + " · " + (META.datum || "27-12-2026");
    return "voorbeeld · geen rev8c-export";
  }
  function bladSrc(src) {
    return (window.REVIT_SHEETS && window.REVIT_SHEETS[src]) || src;
  }
  function bladMeta(code) {
    var b = META.bladen || [];
    for (var i = 0; i < b.length; i++) if (b[i].code === code) return b[i];
    return b[0] || { code: "W-02", naam: "Plattegrond", src: "tekeningen/W-02.png", w: 2200, h: 1557 };
  }
  function partOf(r) { return (r && r[7]) || ""; }
  function bladOf(r) { return (r && r[9]) || "W-02"; }
  function uiteindeOf(r) { return (r && r[10]) || "Haaks / haaks"; }

  /* Zones in procenten van het blad: [x, y, b, h] */
  var ZONES = {
    "W-02": {
      achter: [31.5, 22.5, 39.5, 7], links: [31.5, 29, 3.5, 31], rechts: [67.5, 29, 3.5, 31], voor: [35, 58.5, 32.5, 4.5],
      kolLA: [31, 22, 5.5, 8], kolRA: [66.5, 22, 5.5, 8], kolLV: [31, 57.5, 5.5, 8], kolRV: [66.5, 57.5, 5.5, 8]
    },
    "W-03": {
      achter: [14, 21.5, 38.5, 4], voor: [14, 58.5, 38.5, 4.5], links: [13.5, 22, 3.5, 40], rechts: [49.5, 22, 3.5, 40],
      palenL: [12.5, 21, 5, 42], palenR: [48.5, 21, 5, 42], palenA: [14, 20.5, 39, 5], palenV: [14, 57.5, 39, 5.5]
    },
    "W-04": {
      dak: [15.5, 23, 37.5, 41], achter: [15.5, 22.5, 37.5, 4], voor: [15.5, 59, 37.5, 5],
      links: [15, 23, 4, 41], rechts: [49.5, 23, 4, 41], hwa: [49, 23.5, 4.5, 6]
    },
    "W-05": { dak: [32.5, 21, 38.5, 40.5], hwa: [67, 21.5, 4, 5] },
    "W-06": { plafond: [33, 22, 37.5, 39.5] },
    "W-07": { links: [8, 20, 40, 48], rechts: [50, 20, 42, 42], dakL: [8, 20, 40, 10], dakR: [50, 20, 42, 9] },
    "W-08": { wand: [6, 12.5, 55, 53], boven: [6, 12.5, 55, 8], onder: [6, 60, 55, 5.5], kolommen: [54, 12.5, 7.5, 53] },
    "W-09": {
      voor: [18, 12, 22.5, 27], achter: [61, 12, 22.5, 27], links: [20.5, 50, 16.5, 27], rechts: [62, 50, 16.5, 27],
      boeiVoor: [18, 12, 22.5, 6], boeiAchter: [61, 12, 22.5, 6], fund: [18, 33, 22.5, 7]
    },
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
      if (/schroef/i.test(r[1])) {
        if (/800/.test(r[1])) { add("palenV"); } else { add("palenA"); add("palenL"); add("palenR"); }
      } else if (/ACHTER/.test(pid)) add("achter");
      else if (/VOOR/.test(pid)) add("voor");
      else { add("links"); add("rechts"); }
    } else if (blad === "W-04") {
      if (g === "HWA") add("hwa");
      else if (/RA01|AF01|achterhout.*achter/i.test(pid + " " + o) && /RA01/.test(pid)) add("achter");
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
      else if (g === "Boei") { add("boeiVoor"); }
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

  function huidigeBlad() {
    var k = state.order + ":" + state.step;
    if (state.blad && state.blad[k]) return state.blad[k];
    return STEP_BLAD[state.step] || "W-02";
  }
  function zetBlad(code) {
    if (!state.blad) state.blad = {};
    state.blad[state.order + ":" + state.step] = code;
  }

  function overlaySvg(blad) {
    var rs = rows();
    var sel = state.sel;
    var h = '<svg class="hl-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="false">';
    // klikzones: alle regels die op dit blad horen, zodat tikken op de tekening het onderdeel kiest
    rs.forEach(function (r, i) {
      if (bladOf(r) !== blad) return;
      zonesVoor(r, blad).forEach(function (z) {
        h += '<rect class="hl-zone" data-zone="' + i + '" x="' + z[0] + '" y="' + z[1] + '" width="' + z[2] + '" height="' + z[3] + '"><title>' + esc(partOf(r) + " · " + r[1]) + "</title></rect>";
      });
    });
    if (sel !== null && sel !== undefined && rs[sel]) {
      var r = rs[sel];
      var zb = blad;
      zonesVoor(r, zb).forEach(function (z) {
        h += '<rect class="hl-on" x="' + z[0] + '" y="' + z[1] + '" width="' + z[2] + '" height="' + z[3] + '" rx="0.6"/>';
      });
      var zz = zonesVoor(r, zb)[0];
      if (zz) {
        var label = partOf(r) || r[1];
        if (label.length > 34) label = label.slice(0, 32) + "…";
        var ly = Math.max(3, zz[1] - 1.2);
        h += '<g class="hl-label"><rect x="' + zz[0] + '" y="' + (ly - 3) + '" width="' + Math.min(46, label.length * 1.15 + 2) + '" height="3.6" rx="0.5"/>' +
          '<text x="' + (zz[0] + 0.8) + '" y="' + (ly - 0.4) + '">' + esc(label) + "</text></g>";
      }
    }
    return h + "</svg>";
  }

  function bladKiezer(blad) {
    var b = META.bladen || [];
    var h = '<div class="blad-kiezer" role="tablist" aria-label="Revit-blad">';
    b.forEach(function (x) {
      h += '<button type="button" class="blad-btn' + (x.code === blad ? " current" : "") + '" data-blad="' + x.code + '" title="' + esc(x.code + " · " + x.naam) + '">' + esc(x.code) + "</button>";
    });
    return h + "</div>";
  }

  function sheetHtml(blad, opt) {
    opt = opt || {};
    var m = bladMeta(blad);
    var rs = rows();
    var sel = state.sel;
    var info = "Blad " + m.code + " · " + m.naam;
    if (sel !== null && sel !== undefined && rs[sel]) {
      info += " · oplicht: " + (partOf(rs[sel]) || rs[sel][1]);
    }
    return '<div class="sheet-wrap">' +
      (opt.kiezer === false ? "" : bladKiezer(blad)) +
      '<div class="sheet-stage"><div class="sheet-box" style="aspect-ratio:' + m.w + " / " + m.h + '">' +
      '<img class="revit-sheet" src="' + bladSrc(m.src) + '" alt="Revit-blad ' + esc(m.code + " " + m.naam) + '" data-full="' + esc(m.code) + '">' +
      overlaySvg(blad) +
      "</div></div>" +
      '<div class="sheet-cap">' + esc(info) + " · tik op een zone om het onderdeel te kiezen</div>" +
      "</div>";
  }

  function oudRevit(key, alt) {
    var pack = (window.REVIT_DRAWINGS && window.REVIT_DRAWINGS[state.order]) || {};
    var src = pack[key] || "";
    return '<figure class="revit-fig"><img class="revit-zoom" src="' + src + '" alt="' + esc(alt) + '"><figcaption>Voorbeeldtekening · tik om te vergroten</figcaption></figure>';
  }

  function zaagPageSize() {
    var w = window.innerWidth, h = window.innerHeight;
    if (!isRev8c()) {
      if (w <= 820) return h < 700 ? 3 : 4;
      if (h <= 640) return 2;
      if (w <= 1180) return 3;
      return 6;
    }
    if (w <= 820) return h < 700 ? 3 : 4;
    if (h <= 640) return 4;
    if (w <= 1180) return 6;
    return 8;
  }

  function zaagLijstHtml() {
    var rs = rows();
    var size = zaagPageSize();
    var pages = Math.max(1, Math.ceil(rs.length / size));
    if (state.zpag >= pages) state.zpag = pages - 1;
    if (state.zpag < 0) state.zpag = 0;
    // als een onderdeel gekozen is via de tekening, spring naar zijn pagina
    if (state.selFollow && state.sel !== null && state.sel !== undefined) {
      state.zpag = Math.floor(state.sel / size);
      state.selFollow = false;
    }
    var start = state.zpag * size;
    var picked = state.zaag[state.order] || {};
    var st = state.stukken[state.order] || {};
    var h = '<div class="zaag-table" id="zaagScroll"><table class="zaag-tbl"><thead><tr><th></th><th>Part_ID</th><th>Onderdeel</th><th class="num">D×B</th><th class="num">Lengte</th><th class="num">Aantal</th><th>Blad</th></tr></thead><tbody>';
    for (var i = start; i < Math.min(rs.length, start + size); i++) {
      var r = rs[i];
      var n = st[i] || 0;
      var on = !!picked[i] || (r[5] && n >= r[5]);
      var sel = state.sel === i;
      h += '<tr class="zaag-row' + (on ? " picked" : "") + (sel ? " sel" : "") + '" data-zi="' + i + '">' +
        '<td><span class="tick" data-tick="' + i + '" title="Afvinken">' + (on ? "✓" : "") + "</span></td>" +
        '<td class="pid" data-pid="' + i + '"><button type="button" class="pid-btn" data-pid="' + i + '">' + esc(partOf(r) || "—") + "</button></td>" +
        "<td>" + esc(r[1]) + '<span class="groep-tag">' + esc(r[0]) + "</span></td>" +
        '<td class="num">' + nl(r[2]) + "×" + nl(r[3]) + "</td>" +
        '<td class="num">' + nl(r[4]) + "</td>" +
        '<td class="num">' + (n ? n + "/" : "") + nl(r[5]) + "</td>" +
        '<td class="bladcel">' + esc(isRev8c() ? bladOf(r) : "") + "</td></tr>";
    }
    h += "</tbody></table></div>";
    h += '<div class="zaag-nav">' +
      '<button type="button" class="zaag-prev" data-zpag="-1"' + (state.zpag === 0 ? " disabled" : "") + ">← Vorige</button>" +
      "<span>Zaaglijst " + (start + 1) + "–" + Math.min(rs.length, start + size) + " van " + rs.length + " · " + esc(revTekst()) + "</span>" +
      '<button type="button" class="zaag-next" data-zpag="1"' + (state.zpag >= pages - 1 ? " disabled" : "") + ">Volgende →</button>" +
      "</div>";
    return h;
  }

  function step1Draw() {
    var o = ORDERS[state.order];
    if (!isRev8c()) {
      return '<div class="tables step1-tables">' +
        '<div class="step1-revit">' + revitSections() + "</div>" +
        '<div class="tbl-wrap zaag-wrap"><div class="tbl-head"><span>Zaaglijst · tik om af te vinken</span><span>' + esc(o.note) + "</span></div>" + zaagLijstHtml() + "</div>" +
        "</div>";
    }
    return '<div class="step1-split step1-tables">' +
      '<div class="step1-revit">' + sheetHtml(huidigeBlad()) + '</div>' +
      '<div class="tbl-wrap zaag-wrap"><div class="tbl-head"><span>Zaaglijst rev8c · ' + rows().length + ' regels · tik Part_ID om op te lichten</span><span>' + esc(orderCode()) + "</span></div>" + zaagLijstHtml() + "</div>" +
      "</div>";
  }

  function drawingFor(n) {
    if (n === 1) return step1Draw();
    if (isRev8c()) {
      var blad = huidigeBlad();
      var extra = "";
      if (n === 5) extra = dakVolgorde();
      return '<div class="step-sheet' + (extra ? " with-seq" : "") + '">' + sheetHtml(blad) + extra + "</div>";
    }
    if (n === 2) return oudRevit("fundering", "Funderingsplan");
    if (n === 3) return oudRevit("wanden", "HSB-wand");
    if (n === 4) return '<div class="revit-pair">' + oudRevit("schuifpui", "Voorgevel schuifpui") + oudRevit("schuifpuiDetail", "Doorsnede schuifpui onderrail") + "</div>";
    if (n === 5) return '<div class="revit-dak">' + oudRevit("dak", "Dakconstructie") + dakVolgorde() + "</div>";
    if (n === 6) return oudRevit("samenbouwen", "Voorgevel samenbouwen");
    return oudRevit("elektra", "Elektratekening");
  }

  /* ---------- verplichte montagecontroles ---------- */
  var VERPLICHT = {
    2: { id: "fundering", titel: "Haaksheid & waterpas fundering vóór opbouw", tekst: "Kruismaten (max. 5 mm verschil) en waterpas van schroefpalen en funderingsbalken gecontroleerd." },
    3: { id: "elektra", titel: "Elektra controleren vóór wand dichtzetten", tekst: "Leidingen, dozen en sparingen in de HSB-wand gecontroleerd voordat de wand wordt dichtgezet." },
    6: { id: "hwa", titel: "HWA en aansluitingen controleren vóór oplevering", tekst: "Hemelwaterafvoer en aansluiting schuifpui gecontroleerd vóór afronden." }
  };
  function verplichtOk(step) {
    var v = VERPLICHT[step];
    if (!v) return true;
    var m = state.verplicht[state.order] || {};
    return !!m[v.id];
  }
  function verplichtHtml(step) {
    var v = VERPLICHT[step];
    if (!v) return "";
    var ok = verplichtOk(step);
    return '<button type="button" class="verplicht' + (ok ? " ok" : "") + '" data-verplicht="' + v.id + '" aria-pressed="' + (ok ? "true" : "false") + '">' +
      '<span class="verplicht-kop">' + (ok ? "✓ Gecontroleerd" : "Verplichte controle") + "</span>" +
      "<strong>" + esc(v.titel) + "</strong>" +
      "<span>" + esc(v.tekst) + "</span></button>";
  }

  /* ---------- zaagtafel ---------- */
  function stukAantal(i) {
    var st = state.stukken[state.order] || {};
    return st[i] || 0;
  }
  function zaagtafelHtml() {
    var rs = rows();
    if (!rs.length) return "<p>Geen zaaglijst.</p>";
    if (state.zt >= rs.length) state.zt = rs.length - 1;
    if (state.zt < 0) state.zt = 0;
    var i = state.zt;
    var r = rs[i];
    var n = stukAantal(i);
    var tot = Number(r[5]) || 0;
    var blad = isRev8c() ? bladOf(r) : "W-02";
    var card = '<article class="zt-card">' +
      '<div class="zt-top"><span class="zt-nr">Kaart ' + (i + 1) + " / " + rs.length + "</span><span class=\"zt-groep\">" + esc(r[0]) + "</span><span class=\"zt-blad\">Blad " + esc(blad) + "</span></div>" +
      '<div class="zt-pid">' + esc(partOf(r) || r[1]) + "</div>" +
      '<div class="zt-naam">' + esc(r[1]) + "</div>" +
      '<div class="zt-maten">' +
        '<div><span>Netto lengte</span><strong>' + nl(r[4]) + ' <small>mm</small></strong></div>' +
        '<div><span>Kopmaat D×B</span><strong>' + nl(r[2]) + "×" + nl(r[3]) + ' <small>mm</small></strong></div>' +
        '<div><span>Aantal</span><strong>' + nl(tot) + "</strong></div>" +
        '<div><span>Uiteinden</span><strong class="zt-eind">' + esc(uiteindeOf(r)) + "</strong></div>" +
      "</div>" +
      '<div class="zt-tel">' + n + " / " + tot + " gezaagd</div>" +
      '<div class="zt-stukken">' + stukkenKnoppen(i, tot, n) + "</div>" +
      (r[8] ? '<p class="zt-opm">' + esc(r[8]) + "</p>" : "") +
      '<div class="zt-knoppen">' +
        '<button type="button" class="zt-big" data-zt="-1"' + (i === 0 ? " disabled" : "") + ">Vorige</button>" +
        '<button type="button" class="zt-big zt-plus" data-ztplus="1">+1 gezaagd</button>' +
        '<button type="button" class="zt-big" data-zt="1"' + (i === rs.length - 1 ? " disabled" : "") + ">Volgende</button>" +
      "</div></article>";
    var tek = isRev8c() ? sheetHtml(blad, { kiezer: false }) : '<div class="sheet-wrap">' + oudRevit("doorsnedeLangs", "Doorsnede") + "</div>";
    return '<div class="zt-layout">' + card + '<div class="zt-tek">' + tek + "</div></div>";
  }
  function stukkenKnoppen(i, tot, n) {
    var h = "";
    var max = Math.min(tot, 12);
    for (var k = 1; k <= max; k++) {
      h += '<button type="button" class="stuk' + (k <= n ? " on" : "") + '" data-stuk="' + i + '" data-stukn="' + k + '" aria-label="Stuk ' + k + '">' + (k <= n ? "✓" : k) + "</button>";
    }
    if (tot > max) h += '<span class="stuk-meer">+' + (tot - max) + " via +1 gezaagd</span>";
    return h;
  }

  /* ---------- TV ---------- */
  function tvHtml() {
    var rs = rows();
    var st = state.stukken[state.order] || {};
    var picked = state.zaag[state.order] || {};
    var open = [];
    var openStuks = 0, totStuks = 0;
    rs.forEach(function (r, i) {
      var tot = Number(r[5]) || 0;
      totStuks += tot;
      var n = picked[i] ? tot : (st[i] || 0);
      if (n < tot) { open.push({ r: r, rest: tot - n, i: i }); openStuks += tot - n; }
    });
    var blad = huidigeBlad();
    if (state.sel !== null && state.sel !== undefined && rs[state.sel] && isRev8c()) blad = bladOf(rs[state.sel]);
    var lijst = open.slice(0, 8).map(function (x) {
      return "<li><strong>" + esc(partOf(x.r) || x.r[1]) + "</strong><span>" + esc(x.r[1]) + "</span><em>" + x.rest + " open · " + nl(x.r[4]) + " mm</em></li>";
    }).join("");
    if (open.length > 8) lijst += "<li class=\"meer\">+ " + (open.length - 8) + " regels nog open</li>";
    if (!open.length) lijst = "<li>Alles gezaagd</li>";
    var stappen = STEPS.map(function (s) {
      return '<span class="tv-stap' + (state.done[s.n] ? " done" : "") + (s.n === state.step ? " current" : "") + '">' + (state.done[s.n] ? "✓" : s.n) + " " + esc(s.short) + "</span>";
    }).join("");
    return '<div class="tv-layout">' +
      '<div class="tv-tek">' + (isRev8c() ? sheetHtml(blad, { kiezer: false }) : oudRevit("doorsnedeLangs", "Doorsnede")) + "</div>" +
      '<aside class="tv-info">' +
        '<div class="tv-kop">' + esc(orderCode()) + " · " + esc(revTekst()) + "</div>" +
        '<div class="tv-groot">' + openStuks + '<small> stuks nog open</small></div>' +
        '<div class="tv-sub">' + open.length + " van " + rs.length + " zaagregels open · " + totStuks + " stuks totaal</div>" +
        '<div class="tv-prog">Stap ' + state.step + " van 7 · " + doneCount() + " / 7 afgerond</div>" +
        '<div class="tv-stappen">' + stappen + "</div>" +
        '<h2>Nog te zagen</h2><ul class="tv-open">' + lijst + "</ul>" +
      "</aside></div>";
  }

  function renderStamp() {
    var el = $("revStamp");
    if (!el) return;
    if (isRev8c()) el.innerHTML = "<strong>" + esc(META.revisie || "rev8c") + "</strong> · " + esc(META.datum || "27-12-2026") + ' · <span id="revOrder">' + esc(orderCode()) + "</span>";
    else el.innerHTML = "<strong>voorbeeld</strong> · " + esc(orderCode());
    var sel = $("orderSel");
    if (sel) sel.value = state.order;
  }

  function renderModes() {
    document.body.classList.toggle("mode-zaagtafel", state.mode === "zaagtafel");
    document.body.classList.toggle("mode-tv", state.mode === "tv");
    document.body.classList.toggle("mode-oplevering", state.mode === "oplevering");
    document.body.classList.toggle("theme-donker", state.theme === "donker");
    document.body.classList.toggle("theme-contrast", state.theme === "contrast");
    document.body.classList.remove("tv");
    document.querySelectorAll("[data-mode]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-mode") === state.mode ? "true" : "false");
    });
    document.querySelectorAll("[data-theme]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-theme") === state.theme ? "true" : "false");
    });
    var zv = $("zaagtafelView"), tv = $("tvView");
    var stage = $("stage"), tl = $("timeline"), bb = document.querySelector(".bottombar");
    var werk = state.mode === "werkplaats";
    if (stage) stage.hidden = !werk;
    if (tl) tl.hidden = !werk;
    if (bb) bb.hidden = !werk;
    if (zv) {
      zv.hidden = state.mode !== "zaagtafel";
      if (state.mode === "zaagtafel") zv.innerHTML = zaagtafelHtml();
    }
    if (tv) {
      tv.hidden = state.mode !== "tv";
      if (state.mode === "tv") tv.innerHTML = tvHtml();
    }
    renderOplevering();
  }

  function kiesOnderdeel(i, fromZone) {
    state.sel = i;
    var r = rows()[i];
    if (r && isRev8c()) {
      if (state.mode === "werkplaats") zetBlad(bladOf(r));
      if (state.mode === "zaagtafel") state.zt = i;
    }
    if (fromZone) state.selFollow = true;
    save();
    render();
  }


  var renderSideOrig = renderSide;
  renderSide = function () {
    renderSideOrig();
    var box = $("sidePane");
    if (!box) return;
    var v = verplichtHtml(state.step);
    if (v) box.insertAdjacentHTML("afterbegin", v);
    if (state.step === 1 && isRev8c()) {
      var note = box.querySelector(".overview-note");
      if (note) note.textContent = "Elektra: 8 regels uit rev8c · één 16A-groep · zie stap 7 en blad E-01";
    }
  };

  var renderOrig = render;
  render = function () {
    renderOrig();
    renderStamp();
    renderModes();
    var b = $("btnDone");
    if (b && !state.done[state.step] && !verplichtOk(state.step)) {
      b.textContent = "Eerst verplichte controle ✓";
    }
  };

  $("btnDone").addEventListener("click", function (e) {
    if (!state.done[state.step] && !verplichtOk(state.step)) {
      e.stopImmediatePropagation();
      var v = VERPLICHT[state.step];
      alert("Verplichte controle eerst afvinken: " + (v ? v.titel : ""));
    }
  }, true);

  document.addEventListener("click", function (e) {
    var mb = e.target.closest("[data-mode]");
    if (mb) {
      state.mode = mb.getAttribute("data-mode");
      save();
      render();
      return;
    }
    var th = e.target.closest("[data-theme]");
    if (th) {
      state.theme = th.getAttribute("data-theme");
      save();
      render();
      return;
    }
    var bb = e.target.closest("[data-blad]");
    if (bb) {
      zetBlad(bb.getAttribute("data-blad"));
      save();
      render();
      return;
    }
    var zp = e.target.closest("[data-zpag]");
    if (zp) {
      state.zpag += parseInt(zp.getAttribute("data-zpag"), 10) || 0;
      render();
      return;
    }
    var pid = e.target.closest("[data-pid]");
    if (pid) {
      e.stopPropagation();
      kiesOnderdeel(parseInt(pid.getAttribute("data-pid"), 10));
      return;
    }
    var zone = e.target.closest("[data-zone]");
    if (zone) {
      kiesOnderdeel(parseInt(zone.getAttribute("data-zone"), 10), true);
      return;
    }
    var tick = e.target.closest("[data-tick]");
    if (tick) {
      e.stopPropagation();
      var i = tick.getAttribute("data-tick");
      if (!state.zaag[state.order]) state.zaag[state.order] = {};
      if (state.zaag[state.order][i]) delete state.zaag[state.order][i];
      else state.zaag[state.order][i] = true;
      save();
      render();
      return;
    }
    var vp = e.target.closest("[data-verplicht]");
    if (vp) {
      var id = vp.getAttribute("data-verplicht");
      if (!state.verplicht[state.order]) state.verplicht[state.order] = {};
      state.verplicht[state.order][id] = !state.verplicht[state.order][id];
      save();
      render();
      return;
    }
    var zm = e.target.closest("[data-zt]");
    if (zm) {
      state.zt += parseInt(zm.getAttribute("data-zt"), 10) || 0;
      state.sel = state.zt;
      save();
      render();
      return;
    }
    var plus = e.target.closest("[data-ztplus]");
    if (plus) {
      var rs = rows();
      var i = state.zt;
      var tot = Number(rs[i] && rs[i][5]) || 0;
      if (!state.stukken[state.order]) state.stukken[state.order] = {};
      var n = state.stukken[state.order][i] || 0;
      state.stukken[state.order][i] = Math.min(tot, n + 1);
      if (state.stukken[state.order][i] >= tot) {
        if (!state.zaag[state.order]) state.zaag[state.order] = {};
        state.zaag[state.order][i] = true;
      }
      save();
      render();
      return;
    }
    var stuk = e.target.closest("[data-stuk]");
    if (stuk) {
      var i2 = parseInt(stuk.getAttribute("data-stuk"), 10);
      var k = parseInt(stuk.getAttribute("data-stukn"), 10);
      if (!state.stukken[state.order]) state.stukken[state.order] = {};
      var cur = state.stukken[state.order][i2] || 0;
      state.stukken[state.order][i2] = (cur === k) ? k - 1 : k;
      save();
      render();
      return;
    }
    var img = e.target.closest("img.revit-sheet");
    if (img && !e.target.closest("[data-zone]")) {
      openLightbox(img.getAttribute("src"), img.getAttribute("alt"));
    }
  });

  $("orderSel").addEventListener("change", function () {
    try {
      var u = new URL(location.href);
      u.searchParams.set("order", orderCode());
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    } catch (e) {}
  });

  function openOrderQr() {
    var code = orderCode();
    var svg = (window.ORDER_QR && window.ORDER_QR[code]) || "";
    var url = "https://monoshort.github.io/overkapping-werkplaats/?order=" + encodeURIComponent(code) + "&v=werkplaats20261227a";
    $("orderQrSub").textContent = code + " · " + revTekst();
    $("orderQrBody").innerHTML = '<div class="orderqr-svg">' + svg + "</div><p class=\"orderqr-url\">" + esc(url) + "</p><p>Scan de QR-code op het werkboekje of de pakbon om deze order en revisie direct te openen.</p>";
    $("orderQrModal").hidden = false;
  }
  $("btnOrderQr").addEventListener("click", openOrderQr);
  $("btnOrderQrClose").addEventListener("click", function () { $("orderQrModal").hidden = true; });
  $("orderQrModal").addEventListener("click", function (e) { if (e.target === $("orderQrModal")) $("orderQrModal").hidden = true; });


  /* ---------- R7: Oplevering (montage-dagplanning & digitaal opleverprotocol) ---------- */
  var PLAN = [
    { id: "fundering", tijd: "07:30–09:30", titel: "Fundering", tekst: "Schroefpalen, funderingsbalken, haaksheid & waterpas" },
    { id: "hsb", tijd: "09:30–12:00", titel: "Opbouw / HSB", tekst: "Kolommen stellen, HSB-wanden plaatsen, elektra vóór dichtzetten" },
    { id: "dak", tijd: "12:30–14:30", titel: "Dak / EPDM", tekst: "Dakconstructie, OSB, EPDM en daktrim" },
    { id: "glas", tijd: "14:30–16:00", titel: "Glaswanden", tekst: "Schuifpuien plaatsen en afstellen" },
    { id: "elektra", tijd: "16:00–16:45", titel: "Elektra", tekst: "Spots, WCD en schakelaar aansluiten en testen" },
    { id: "oplevering", tijd: "16:45–17:30", titel: "Oplevering", tekst: "Eindcontrole, foto's, handtekening klant" }
  ];
  var EIND = [
    { id: "waterpas", titel: "Waterpas & haaksheid" },
    { id: "pui", titel: "Schuifpuien lopen soepel" },
    { id: "elektra", titel: "Elektra getest" },
    { id: "epdm", titel: "EPDM / HWA dicht" },
    { id: "terrein", titel: "Terrein schoon" }
  ];
  function oplData() {
    if (!state.oplev) state.oplev = {};
    var o = state.oplev[state.order];
    if (!o) o = state.oplev[state.order] = { plan: {}, eind: {}, fotos: [], sig: "", klant: "", datum: "" };
    o.plan = o.plan || {}; o.eind = o.eind || {}; o.fotos = o.fotos || [];
    return o;
  }
  function vandaag() {
    var d = new Date();
    return String(d.getDate()).padStart(2, "0") + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + d.getFullYear();
  }
  function opleveringHtml() {
    var o = oplData();
    var tab = state.oplTab === "protocol" ? "protocol" : "planning";
    var planOk = PLAN.filter(function (p) { return o.plan[p.id] && o.plan[p.id].ok; }).length;
    var eindOk = EIND.filter(function (p) { return o.eind[p.id]; }).length;
    var plan = PLAN.map(function (p) {
      var s = o.plan[p.id] || {};
      return '<div class="opl-blok' + (s.ok ? " ok" : "") + '">' +
        '<button type="button" class="opl-vink" data-opl-plan="' + p.id + '" aria-pressed="' + (s.ok ? "true" : "false") + '">' + (s.ok ? "✓" : "") + "</button>" +
        '<div class="opl-blok-tekst"><strong>' + esc(p.titel) + '</strong><span class="opl-tijd">' + esc(p.tijd) + '</span><small>' + esc(p.tekst) + "</small></div>" +
        '<input type="text" class="opl-notitie" data-opl-note="' + p.id + '" maxlength="80" placeholder="Notitie" value="' + esc(s.note || "") + '" aria-label="Notitie ' + esc(p.titel) + '">' +
        "</div>";
    }).join("");
    var eind = EIND.map(function (p) {
      var ok = !!o.eind[p.id];
      return '<button type="button" class="opl-eind' + (ok ? " ok" : "") + '" data-opl-eind="' + p.id + '" aria-pressed="' + (ok ? "true" : "false") + '"><span class="opl-vink klein">' + (ok ? "✓" : "") + "</span>" + esc(p.titel) + "</button>";
    }).join("");
    var fotos = o.fotos.map(function (f, i) {
      return '<span class="opl-foto"><img src="' + f + '" alt="Opleverfoto ' + (i + 1) + '"><button type="button" data-opl-foto-weg="' + i + '" aria-label="Foto ' + (i + 1) + ' verwijderen">✕</button></span>';
    }).join("");
    return '<div class="opl-layout" data-opltab="' + tab + '">' +
      '<div class="opl-tabs" role="group" aria-label="Oplevering onderdelen">' +
        '<button type="button" class="opl-tab" data-opl-tab="planning" aria-pressed="' + (tab === "planning") + '">Dagplanning ' + planOk + "/6</button>" +
        '<button type="button" class="opl-tab" data-opl-tab="protocol" aria-pressed="' + (tab === "protocol") + '">Opleverprotocol ' + eindOk + "/5</button>" +
      "</div>" +
      '<section class="opl-paneel opl-plan"><header class="opl-kop"><h2>Montage-dagplanning</h2><span>' + planOk + " / 6 blokken klaar · " + esc(orderCode()) + "</span></header>" +
        '<div class="opl-blokken">' + plan + "</div></section>" +
      '<section class="opl-paneel opl-protocol"><header class="opl-kop"><h2>Digitaal opleverprotocol</h2><span>' + eindOk + " / 5 eindcontroles · " + esc(revTekst()) + "</span></header>" +
        '<div class="opl-eind-lijst">' + eind + "</div>" +
        '<div class="opl-fotos-rij"><label class="opl-foto-knop">Foto\'s toevoegen<input type="file" id="oplFotoInput" accept="image/*" capture="environment" multiple hidden></label>' +
          '<div class="opl-fotos" id="oplFotos">' + (fotos || '<span class="opl-leeg">Nog geen foto\'s</span>') + "</div></div>" +
        '<div class="opl-sig-rij"><div class="opl-sig-kop"><span>Handtekening klant</span><button type="button" class="opl-klein" id="oplSigWis">Wissen</button></div>' +
          '<canvas id="oplSig" class="opl-sig" aria-label="Handtekeningvlak"></canvas></div>' +
        '<div class="opl-velden"><label>Naam klant<input type="text" id="oplKlant" maxlength="60" value="' + esc(o.klant || "") + '" placeholder="Naam klant"></label>' +
          '<label>Datum<input type="text" id="oplDatum" maxlength="10" value="' + esc(o.datum || vandaag()) + '" placeholder="dd-mm-jjjj"></label></div>' +
        '<div class="opl-export"><button type="button" class="opl-exp" id="oplExpPdf">Exporteer opleverrapport (PDF)</button><button type="button" class="opl-exp sec" id="oplExpJson">Exporteer (JSON)</button></div>' +
      "</section></div>";
  }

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
    if (o.sig) {
      var img = new Image();
      img.onload = function () { ctx.drawImage(img, 0, 0, c.width, c.height); };
      img.src = o.sig;
    }
    function pos(e) {
      var b = c.getBoundingClientRect();
      return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height];
    }
    c.onpointerdown = function (e) {
      e.preventDefault();
      sigTekent = true; sigVuil = false;
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
      sigVorige = pos(e);
    };
    c.onpointermove = function (e) {
      if (!sigTekent) return;
      e.preventDefault();
      var p = pos(e);
      ctx.strokeStyle = "#10243a"; ctx.lineWidth = 2.4 * dpr; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(sigVorige[0], sigVorige[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
      sigVorige = p; sigVuil = true;
    };
    function einde() {
      if (!sigTekent) return;
      sigTekent = false;
      if (sigVuil) { oplData().sig = c.toDataURL("image/png"); save(); }
    }
    c.onpointerup = einde; c.onpointercancel = einde; c.onpointerleave = einde;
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
    L.push("EINDCONTROLE");
    EIND.forEach(function (p) { L.push((o.eind[p.id] ? "[x] " : "[ ] ") + p.titel); });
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
      eindcontrole: EIND.map(function (p) { return { punt: p.titel, ok: !!o.eind[p.id] }; }),
      fotos: o.fotos, klant: o.klant || "", datum: o.datum || vandaag(), handtekening: o.sig || ""
    };
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "Opleverrapport-" + orderCode() + ".json");
  }

  function renderOplevering() {
    var ov = $("opleveringView");
    if (!ov) return;
    ov.hidden = state.mode !== "oplevering";
    if (state.mode !== "oplevering") return;
    var act = document.activeElement;
    var focusNote = act && act.getAttribute && act.getAttribute("data-opl-note");
    ov.innerHTML = opleveringHtml();
    sigInit();
    if (focusNote) {
      var inp = ov.querySelector('[data-opl-note="' + focusNote + '"]');
      if (inp) inp.focus();
    }
  }


  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-opl-plan]"))) {
      var o = oplData(), id = t.getAttribute("data-opl-plan");
      o.plan[id] = o.plan[id] || {};
      o.plan[id].ok = !o.plan[id].ok;
      save(); render(); return;
    }
    if ((t = e.target.closest("[data-opl-eind]"))) {
      var o2 = oplData(), id2 = t.getAttribute("data-opl-eind");
      o2.eind[id2] = !o2.eind[id2];
      save(); render(); return;
    }
    if ((t = e.target.closest("[data-opl-tab]"))) {
      state.oplTab = t.getAttribute("data-opl-tab");
      save(); render(); return;
    }
    if ((t = e.target.closest("[data-opl-foto-weg]"))) {
      oplData().fotos.splice(parseInt(t.getAttribute("data-opl-foto-weg"), 10), 1);
      save(); render(); return;
    }
    if (e.target.closest("#oplSigWis")) { oplData().sig = ""; save(); render(); return; }
    if (e.target.closest("#oplExpPdf")) { exporteerPdf(); return; }
    if (e.target.closest("#oplExpJson")) { exporteerJson(); return; }
  });
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.matches && el.matches("[data-opl-note]")) {
      var o = oplData(), id = el.getAttribute("data-opl-note");
      o.plan[id] = o.plan[id] || {};
      o.plan[id].note = el.value;
      save();
    } else if (el.id === "oplKlant") { oplData().klant = el.value; save(); }
    else if (el.id === "oplDatum") { oplData().datum = el.value; save(); }
  });
  document.addEventListener("change", function (e) {
    if (e.target.id !== "oplFotoInput") return;
    var files = Array.prototype.slice.call(e.target.files || []);
    var o = oplData();
    var ruimte = Math.max(0, 6 - o.fotos.length);
    files = files.slice(0, ruimte);
    var left = files.length;
    if (!left) { if ((e.target.files || []).length) alert("Maximaal 6 foto's per oplevering."); return; }
    files.forEach(function (f) {
      verkleinFoto(f, function (d) {
        if (d) o.fotos.push(d);
        left--;
        if (left === 0) { save(); render(); }
      });
    });
  });


  /* PDF's worden pas bij een klik als tekstmodules geladen. */
  var PDF_DEFS = {
    "werkboekje": {
        "naam": "Tuinoverkapping-Twente-Werkboekje-A4-4000x3000-rev8c.pdf",
        "delen": [
            "pdf-werkboekje-1.js",
            "pdf-werkboekje-2.js",
            "pdf-werkboekje-3.js"
        ],
        "knop": "btnPdfBoek"
    },
    "elektra": {
        "naam": "Tuinoverkapping-Twente-Elektra-A4-4000x3000-rev8c.pdf",
        "delen": [
            "pdf-elektra.js"
        ],
        "knop": "btnPdfElek"
    },
    "zaaglijst": {
        "naam": "Zaaglijst-4000x3000-rev8c.pdf",
        "delen": [
            "pdf-zaaglijst.js"
        ],
        "knop": "btnPdfZaag"
    }
};
  var pdfLoads = {};
  var pdfUrls = {};
  function loadPdfPart(name) {
    if (window.WERKPLAATS_PDF && window.WERKPLAATS_PDF[name]) return Promise.resolve(window.WERKPLAATS_PDF[name]);
    if (!pdfLoads[name]) {
      pdfLoads[name] = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = name + "?v=werkplaats20261227a";
        s.async = true;
        s.onload = function () {
          s.remove();
          var data = window.WERKPLAATS_PDF && window.WERKPLAATS_PDF[name];
          if (data) resolve(data);
          else { delete pdfLoads[name]; reject(new Error("PDF-module leeg: " + name)); }
        };
        s.onerror = function () {
          s.remove();
          delete pdfLoads[name];
          reject(new Error("PDF-module niet geladen: " + name));
        };
        document.head.appendChild(s);
      });
    }
    return pdfLoads[name];
  }
  function getPdfUrl(key) {
    if (!pdfUrls[key]) {
      var def = PDF_DEFS[key];
      pdfUrls[key] = Promise.all(def.delen.map(loadPdfPart)).then(function (chunks) {
        var bin = atob(chunks.join(""));
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        var blob = new Blob([bytes], { type: "application/pdf" });
        var url = URL.createObjectURL(blob);
        def.delen.forEach(function (name) { delete window.WERKPLAATS_PDF[name]; delete pdfLoads[name]; });
        return url;
      }).catch(function (err) {
        delete pdfUrls[key];
        throw err;
      });
    }
    return pdfUrls[key];
  }
  function openEmbeddedPdf(e, key) {
    e.preventDefault();
    var def = PDF_DEFS[key];
    var btn = $(def.knop);
    if (btn.getAttribute("aria-busy") === "true") return;
    btn.setAttribute("aria-busy", "true");
    getPdfUrl(key).then(function (url) {
      btn.removeAttribute("aria-busy");
      var a = document.createElement("a");
      a.href = url;
      a.download = def.naam;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }).catch(function (err) {
      btn.removeAttribute("aria-busy");
      console.error(err);
      alert("De PDF kon niet worden geladen. Controleer de verbinding en probeer het opnieuw.");
    });
  }
  Object.keys(PDF_DEFS).forEach(function (key) {
    var btn = $(PDF_DEFS[key].knop);
    if (!btn) return;
    btn.addEventListener("click", function (e) { openEmbeddedPdf(e, key); });
    btn.addEventListener("auxclick", function (e) { if (e.button === 1) openEmbeddedPdf(e, key); });
  });

  window.addEventListener("resize", function () { render(); });

  render();
})();
