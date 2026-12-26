/* Werkplaats- & Montagegids - Tuinoverkapping Twente */
(function () {
  "use strict";

  var STORE = "tt-werkplaats-gids-v1";
  var BASE_URL = "https://monoshort.github.io/overkapping-werkplaats/?v=werkplaats20261226b";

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
    var s = { step: 1, done: {}, checks: {}, zaag: {}, pak: {}, niels: null, order: "4000x3000", tv: false };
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
        }
      }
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
      var s = (Math.round(v * 10) / 10).toString();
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
    h += '<tr class="grp"><td>Elektra</td><td class="num">—</td><td class="num">—</td></tr>';
    h += '<tr><td colspan="3">Eén 16A-groep · plafondspots 230V · dubbele WCD · schakelaar (zie stap 7)</td></tr>';
    h += "</tbody></table>";
    return h;
  }

  function zaagHtml() {
    var rs = rows();
    var key = state.order;
    var picked = state.zaag[key] || {};
    var h = '<table><thead><tr><th></th><th>Onderdeel</th><th class="num">D×B</th><th class="num">Lengte</th><th class="num">Aantal</th></tr></thead><tbody>';
    var last = null;
    rs.forEach(function (r, i) {
      if (r[0] !== last) {
        h += '<tr class="grp"><td colspan="5">' + esc(GROEP_LABEL[r[0]] || r[0]) + "</td></tr>";
        last = r[0];
      }
      var on = !!picked[i];
      h += '<tr class="zaag-row' + (on ? " picked" : "") + '" data-zi="' + i + '">' +
        '<td><span class="tick">' + (on ? "✓" : "") + "</span></td>" +
        "<td>" + esc(r[1]) + "</td>" +
        '<td class="num">' + nl(r[2]) + "×" + nl(r[3]) + "</td>" +
        '<td class="num">' + nl(r[4]) + "</td>" +
        '<td class="num">' + nl(r[5]) + "</td></tr>";
    });
    h += "</tbody></table>";
    return h;
  }

  function step1Draw() {
    var o = ORDERS[state.order];
    return '<div class="tables">' +
      '<div class="tbl-wrap"><div class="tbl-head"><span>Overzicht materialen</span><span>' + esc(o.label) + "</span></div><div class=\"tbl-scroll\">" + overviewHtml() + "</div></div>" +
      '<div class="tbl-wrap"><div class="tbl-head"><span>Zaaglijst · tik om af te vinken</span><span>' + esc(o.note) + "</span></div><div class=\"tbl-scroll\" id=\"zaagScroll\">" + zaagHtml() + "</div></div>" +
      "</div>";
  }

  function drawingFor(n) {
    if (n === 1) return step1Draw();
    if (n === 2) return svgFundering();
    if (n === 3) return svgWanden();
    if (n === 4) return svgSchuifpui();
    if (n === 5) return svgDak();
    if (n === 6) return svgSamenbouwen();
    return svgElektra();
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

  function renderSide() {
    var s = STEPS[state.step - 1];
    var ck = state.checks[state.step] || {};
    var h = '<div class="stepno">Stap ' + s.n + " van 7</div><h1>" + esc(s.title) + "</h1><ul class=\"checks\">";
    s.checks.forEach(function (c, i) {
      var on = !!ck[i];
      h += '<li><button type="button" class="check' + (on ? " on" : "") + '" data-ci="' + i + '"><span class="box">' + (on ? "✓" : "") + "</span><span>" + esc(c) + "</span></button></li>";
    });
    h += "</ul>";
    if (state.step === 7) h += '<div class="badge-open">Open punt Niels: evt. plug-and-play systeem</div>';
    if (state.step === 6) h += '<div class="badge-open">HWA-hoek: instelbaar per woning</div>';
    if (state.step === 1 && state.order === "5000x3500") h += '<div class="badge-open">Tekeningen stap 2–7 tonen voorbeeld 4000 × 3000 mm</div>';
    h += qrCard(state.step);
    $("sidePane").innerHTML = h;
  }

  function renderDraw() {
    var s = STEPS[state.step - 1];
    var sub = state.step === 1 ? ORDERS[state.order].note : "Tekening: voorbeeld 4000 × 3000 mm";
    $("drawPane").classList.toggle("step1", state.step === 1);
    $("drawPane").innerHTML = '<div class="draw-title"><h2>' + esc(s.title) + '</h2><span class="sub">' + esc(sub) + '</span></div><div class="draw-body">' + drawingFor(state.step) + "</div>" +
      (state.step === 7 ? photoCardHtml() : "");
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
    state = { step: 1, done: {}, checks: {}, zaag: {}, pak: {}, niels: null, order: state.order, tv: state.tv };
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
  });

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
  $("drawPane").addEventListener("change", function (e) {
    if (e.target.id !== "photoInput") return;
    var files = Array.prototype.slice.call(e.target.files || []);
    var chain = Promise.resolve();
    files.forEach(function (f) {
      if (f && /^image\//.test(f.type)) chain = chain.then(function () { return photoAdd(f); });
    });
    chain.then(function () { renderPhotos(); });
    e.target.value = "";
  });
  $("drawPane").addEventListener("click", function (e) {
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
    // zaaglijst
    h += '<section class="sheet">' + head("Stap 1 · Zaaglijst", 1) + "<h1>Zaaglijst</h1><p>" + esc(o.note) + " · maten in mm</p>" +
      zaagHtml().replace(/<span class="tick">✓?<\/span>/g, "☐") + "</section>";
    STEPS.forEach(function (s) {
      if (s.n === 1) return;
      var land = (s.n === 3 || s.n === 5 || s.n === 2);
      h += '<section class="sheet' + (land ? " land" : "") + '">' + head("Stap " + s.n + " van 7", s.n) +
        "<h1>" + esc(s.title) + "</h1>" +
        '<div class="p-fig">' + drawingFor(s.n) + "</div>" +
        printChecks(s);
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
      '<img class="detail-render" src="render-overkapping.jpg" alt="Configurator-render van de overkapping">' +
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

  render();
})();
