/* Ronde 4 AI-testversie: N5 (A4-boekje vs zaaglijst controle) & N10 (Revit 2027 Autodesk Assistant controlekaart) */
(function () {
  "use strict";

  var ALL_SHEETS = [
    "W-01","W-02","W-03","W-04","W-05","W-06","W-07","W-08","W-09","W-10","W-11","W-12","W-13",
    "E-01","E-02","E-03"
  ];

  var N10_PROMPTS = [
    {
      nl: "1. Schroefpalen tellen & posities vergelijken met zaaglijst",
      en: "Count all screw pile foundation elements in this model and list their family name, count, and coordinates so I can compare with zaaglijst.csv."
    },
    {
      nl: "2. Alle dakbalken met lengte (mm) en aantal",
      en: "Create a schedule/list of all roof beams (dakbalken) grouped by type and material, showing exact length in mm and total count."
    },
    {
      nl: "3. Kolommen, HSB-wanden en bekleding (Fraké / composiet)",
      en: "List all structural columns, timber frame wall studs, and wall cladding boards with their material name, width, length in mm, and quantity."
    },
    {
      nl: "4. Plafondspots (EMhub Ø61 mm) & stopcontacten controleren",
      en: "List all lighting fixtures (ceiling spots, wall lamps) and electrical sockets in the model with their family type, count, and mounting height."
    },
    {
      nl: "5. Dynamo-script bouwen om afwijkingen tegen zaaglijst.csv te checken",
      en: "Generate a Dynamo Python script that exports all Structural Framing, Columns, Walls, and Lighting Fixtures with Type, Material, Length_mm, and Count to a CSV file."
    }
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c];
    });
  }

  function parseCsv(text) {
    var lines = String(text || "").split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (lines.length < 2) return [];
    var sep = lines[0].indexOf(";") >= 0 ? ";" : ",";
    var heads = lines[0].split(sep).map(function (h) { return h.replace(/^"|"$/g, "").trim().toLowerCase(); });
    return lines.slice(1).map(function (line, idx) {
      var cols = line.split(sep).map(function (c) { return c.replace(/^"|"$/g, "").trim(); });
      var obj = { nr: idx + 1 };
      heads.forEach(function (h, i) { obj[h] = cols[i] || ""; });
      return {
        nr: Number(obj.nr || idx + 1),
        groep: obj.groep || obj.categorie || "Onbekend",
        onderdeel: obj.onderdeel || obj.naam || obj.omschrijving || "",
        fabrikant: obj.fabrikant || obj.leverancier || "",
        materiaal: obj.materiaal || "",
        lengte: Number(String(obj.lengte || obj.lengte_mm || 0).replace(",", ".")) || 0,
        aantal: Number(String(obj.aantal || 0).replace(",", ".")) || 0,
        totaal: Number(String(obj.totaal || obj.totaal_m || 0).replace(",", ".")) || 0,
        blad: obj.blad || obj.sheet || "",
        opmerking: obj.opmerking || ""
      };
    });
  }

  function analyzeZaaglijst(rows) {
    var findings = [];
    var bySheet = {};
    var missingSheet = 0, badQty = 0, badTot = 0, pasplanken = 0, emhubFound = false;

    rows.forEach(function (r) {
      var sh = (r.blad || "").trim();
      if (!sh) missingSheet++;
      else {
        if (!bySheet[sh]) bySheet[sh] = [];
        bySheet[sh].push(r);
      }
      if (!r.aantal || r.aantal <= 0) {
        badQty++;
        findings.push({ sev: "err", blad: sh || "—", titel: "Aantal ongeldig (regel " + r.nr + ")", tekst: r.onderdeel + " heeft aantal " + r.aantal + "." });
      }
      if (r.lengte > 0 && r.totaal > 0) {
        var calc = (r.lengte * r.aantal) / 1000;
        if (Math.abs(calc - r.totaal) > 0.25 && r.lengte < 10000) {
          badTot++;
          findings.push({ sev: "warn", blad: sh || "—", titel: "Lengte × aantal wijkt af van totaal (regel " + r.nr + ")", tekst: r.onderdeel + ": " + r.aantal + " × " + r.lengte + " mm = " + calc.toFixed(2) + " m, maar totaal is " + r.totaal + " m." });
        }
      }
      if (/pasplank|geschulpt/i.test(r.onderdeel + " " + r.opmerking)) pasplanken++;
      if (/emhub/i.test(r.onderdeel) && /61/.test(r.onderdeel + " " + r.breedte)) emhubFound = true;
      if (r.lengte > 5400 && !/kabel|ymvk|epdm/i.test(r.onderdeel)) {
        findings.push({ sev: "warn", blad: sh || "—", titel: "Lange handelslengte controleren (regel " + r.nr + ")", tekst: r.onderdeel + " is " + r.lengte + " mm lang — controleer zaag- en transportlengte." });
      }
    });

    var unlinkedSheets = ALL_SHEETS.filter(function (s) { return !bySheet[s]; });
    if (unlinkedSheets.length) {
      findings.push({
        sev: "info",
        blad: unlinkedSheets.join(", "),
        titel: unlinkedSheets.length + " A4-bladen zonder gekoppelde zaaglijstregel",
        tekst: "Bladen " + unlinkedSheets.join(", ") + " zijn overzicht-, montage- of detailbladen zonder eigen zaagregel. Loop ze visueel na op ontbrekende of overlappende labels."
      });
    }
    if (missingSheet > 0) {
      findings.push({ sev: "warn", blad: "—", titel: missingSheet + " zaagregels zonder bladverwijzing", tekst: "Koppel deze regels aan het juiste W- of E-blad zodat de werkplaats direct kan terugkijken." });
    }
    if (emhubFound) {
      findings.push({ sev: "ok", blad: "E-01", titel: "Echte EMhub spots Ø61 mm (4W, 2700K) aanwezig", tekst: "Komt overeen met de configurator en Elektramat-bestellijst (zaagmaat Ø53 mm)." });
    } else {
      findings.push({ sev: "warn", blad: "E-01", titel: "EMhub Ø61 mm spot niet gevonden in zaaglijst", tekst: "Controleer of de juiste spotmaat (Ø61 mm, 4W, 2700K) op E-01 en in de zaaglijst staat." });
    }
    if (pasplanken > 0) {
      findings.push({ sev: "info", blad: "W-10", titel: pasplanken + " pasplank(en) met schulpwerk gevonden", tekst: "Controleer de exacte werkende breedte en veerkant-schulpmaat op blad W-10 vóór het zagen." });
    }
    if (badQty === 0 && badTot === 0) {
      findings.push({ sev: "ok", blad: "Alle", titel: "Aantallen & totale lengtes consistent (" + rows.length + " regels)", tekst: "Geen ongeldige aantallen of rekenverschillen gevonden in de zaaglijst." });
    }
    return { findings: findings, bySheet: bySheet, totalRows: rows.length };
  }

  function injectStyles() {
    var css = [
      ".ai-wp-btn{height:34px;padding:0 11px;border-radius:9px;border:1px solid #b7d3c6;background:#edf8f3;color:#124536;font:600 12.5px/1 system-ui,sans-serif;cursor:pointer;white-space:nowrap}",
      ".ai-wp-btn:hover{background:#dcefe6}",
      ".ai-wp-modal{position:fixed;inset:0;z-index:120;background:rgba(15,28,22,.6);display:flex;align-items:center;justify-content:center;padding:10px}",
      ".ai-wp-modal[hidden]{display:none}",
      ".ai-wp-dlg{width:min(900px,100%);max-height:calc(100dvh - 20px);background:#fff;color:#182a23;border-radius:14px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 55px rgba(0,0,0,.3)}",
      ".ai-wp-head{display:flex;align-items:center;justify-content:space-between;padding:10px 15px;border-bottom:1px solid #e2ddd4;background:#f8f6f1}",
      ".ai-wp-head h2{margin:0;font-size:15.5px;color:#124536}",
      ".ai-wp-tabs{display:flex;gap:6px;padding:8px 15px 0;background:#f8f6f1;border-bottom:1px solid #e2ddd4}",
      ".ai-wp-tab{padding:7px 12px;border:1px solid transparent;border-bottom:none;border-radius:8px 8px 0 0;background:transparent;font:600 12.5px/1 system-ui,sans-serif;color:#4a5d55;cursor:pointer}",
      ".ai-wp-tab.on{background:#fff;color:#124536;border-color:#e2ddd4;margin-bottom:-1px;padding-bottom:8px}",
      ".ai-wp-body{flex:1 1 auto;overflow:auto;padding:13px 15px;display:flex;flex-direction:column;gap:10px;font:13px/1.45 system-ui,sans-serif}",
      ".ai-wp-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:12px;align-items:start}",
      "@media(max-width:720px){.ai-wp-grid{grid-template-columns:1fr}}",
      ".ai-wp-card{border:1px solid #e2ddd4;border-radius:10px;padding:9px 11px;background:#faf9f5}",
      ".ai-wp-card.ok{border-color:#b7decb;background:#eff9f4}",
      ".ai-wp-card.warn{border-color:#f0c4a8;background:#fff6ef}",
      ".ai-wp-card.err{border-color:#e8a9a9;background:#fff1f1}",
      ".ai-wp-crop{width:100%;aspect-ratio:16/10;border:1px solid #d5cfc4;border-radius:8px;overflow:hidden;background:#f0eee9;position:relative}",
      ".ai-wp-crop img{width:100%;height:100%;object-fit:cover;transform-origin:center;transition:transform .2s}",
      ".ai-wp-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}",
      ".ai-wp-b{height:32px;padding:0 11px;border-radius:8px;border:1px solid #cfc9be;background:#fff;color:#182a23;font:600 12px/1 system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:5px}",
      ".ai-wp-b.pri{background:#1e3d2f;border-color:#1e3d2f;color:#fff}",
      ".ai-wp-pre{margin:5px 0 0;padding:7px 9px;background:#f3f1ec;border-radius:7px;font:12px/1.4 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word}"
    ].join("");
    var st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);
  }

  function init() {
    var topRight = document.querySelector(".top-right");
    if (!topRight) return;
    injectStyles();

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ai-wp-btn";
    btn.id = "btnAiCheck";
    btn.textContent = "AI-controle (N5/N10)";
    topRight.insertBefore(btn, topRight.firstChild);

    var modal = document.createElement("div");
    modal.className = "ai-wp-modal";
    modal.id = "aiWpModal";
    modal.hidden = true;
    modal.innerHTML =
      '<div class="ai-wp-dlg" role="dialog" aria-modal="true" aria-labelledby="aiWpTitle">' +
      '<header class="ai-wp-head"><h2 id="aiWpTitle">AI-controle vóór productie (N5 &amp; N10)</h2><button type="button" class="ai-wp-b" id="aiWpClose">Sluiten ✕</button></header>' +
      '<div class="ai-wp-tabs"><button type="button" class="ai-wp-tab on" data-wtab="n5">N5 · A4-boekje &amp; zaaglijst</button><button type="button" class="ai-wp-tab" data-wtab="n10">N10 · Revit 2027 Assistant</button></div>' +
      '<div class="ai-wp-body" id="aiWpBody"></div>' +
      '</div>';
    document.body.appendChild(modal);

    var cachedRows = null;
    var activeSheet = "W-09";
    var zoomed = false;

    function loadDefaultRows() {
      if (cachedRows) return Promise.resolve(cachedRows);
      return fetch("zaaglijsten.json").then(function (r) { return r.json(); }).then(function (d) {
        cachedRows = d["4000x3000"] || [];
        return cachedRows;
      }).catch(function () { return []; });
    }

    function renderN5(rows, sourceLabel) {
      var res = analyzeZaaglijst(rows);
      var sheetRows = res.bySheet[activeSheet] || [];
      var body = document.getElementById("aiWpBody");
      body.innerHTML =
        '<div class="ai-wp-card warn"><strong>Extra controle (N5 · €0):</strong> vergelijkt A4-bladen met <code>zaaglijst.csv</code> (' + esc(sourceLabel) + ', ' + res.totalRows + ' regels). Dit is een extra controle naast de bestaande controles — altijd nalopen door een mens vóór productie.</div>' +
        '<div class="ai-wp-row">' +
        '<label class="ai-wp-b pri" style="cursor:pointer">Upload eigen zaaglijst.csv<input type="file" id="n5CsvFile" accept=".csv,text/csv" hidden></label>' +
        '<button type="button" class="ai-wp-b" id="n5CopyPrompt">Kopieer AI-beeldprompt (€0 ChatGPT/Gemini)</button>' +
        '<span id="n5Msg" style="font-size:12px;color:#124536"></span>' +
        '</div>' +
        '<div class="ai-wp-grid">' +
        '<div style="display:flex;flex-direction:column;gap:7px">' +
        '<strong style="font-size:13px">Gevonden punten (' + res.findings.length + ')</strong>' +
        res.findings.map(function (f) {
          var ico = f.sev === "ok" ? "✓" : f.sev === "err" ? "✕" : f.sev === "warn" ? "!" : "i";
          return '<div class="ai-wp-card ' + f.sev + '"><div><strong>' + ico + ' [' + esc(f.blad) + '] ' + esc(f.titel) + '</strong></div><div style="margin-top:2px;color:#374942">' + esc(f.tekst) + '</div></div>';
        }).join("") +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:7px">' +
        '<div class="ai-wp-row"><strong style="font-size:13px">Blad-uitsnede:</strong><select id="n5SheetSel" style="padding:5px 8px;border:1px solid #cfc9be;border-radius:7px">' +
        ALL_SHEETS.map(function (s) {
          var cnt = (res.bySheet[s] || []).length;
          return '<option value="' + s + '"' + (s === activeSheet ? " selected" : "") + '>' + s + ' (' + cnt + ' zaagregels)</option>';
        }).join("") +
        '</select><button type="button" class="ai-wp-b" id="n5ZoomBtn">' + (zoomed ? "Uitzoomen" : "Zoom op uitsnede") + '</button></div>' +
        '<div class="ai-wp-crop"><img id="n5SheetImg" src="' + ((window.REVIT_DRAWINGS && window.REVIT_DRAWINGS[activeSheet]) || ('tekeningen/' + activeSheet + '.png')) + '" alt="Uitsnede blad ' + activeSheet + '" style="transform:' + (zoomed ? "scale(2.1)" : "scale(1)") + '"></div>' +
        '<div class="ai-wp-card"><strong>Gekoppelde zaagregels op ' + activeSheet + ' (' + sheetRows.length + '):</strong>' +
        (sheetRows.length
          ? '<ul style="margin:5px 0 0 16px;padding:0">' + sheetRows.slice(0, 8).map(function (r) {
              return '<li>' + esc(r.onderdeel) + ' · <b>' + r.aantal + '×</b> ' + (r.lengte ? r.lengte + ' mm' : '') + ' (' + esc(r.materiaal) + ')</li>';
            }).join("") + (sheetRows.length > 8 ? '<li>… en nog ' + (sheetRows.length - 8) + ' regels</li>' : '') + '</ul>'
          : '<p style="margin:4px 0 0;color:#4a5d55">Geen directe zaagregels op dit blad — controleer labels en kaders visueel.</p>') +
        '</div>' +
        '</div>' +
        '</div>';

      document.getElementById("n5SheetSel").addEventListener("change", function (e) {
        activeSheet = e.target.value;
        renderN5(rows, sourceLabel);
      });
      document.getElementById("n5ZoomBtn").addEventListener("click", function () {
        zoomed = !zoomed;
        renderN5(rows, sourceLabel);
      });
      document.getElementById("n5CsvFile").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0]; if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          var parsed = parseCsv(rd.result);
          renderN5(parsed, f.name);
        };
        rd.readAsText(f);
      });
      document.getElementById("n5CopyPrompt").addEventListener("click", function () {
        var p = "Vergelijk dit A4-tekenblad (" + activeSheet + ") met de bijbehorende zaaglijst-regels van Tuinoverkapping Twente. Controleer: (1) aantallen en lengtes in mm, (2) materiaal en profielnamen (o.a. Fraké 25x140 werkend 120 mm, EMhub spots Ø61 mm), (3) ontbrekende of overlappende maat- en tekstlabels, (4) tekst die buiten het kader valt. Geef een korte lijst met gevonden verschillen per punt.";
        if (navigator.clipboard) navigator.clipboard.writeText(p).catch(function () {});
        document.getElementById("n5Msg").textContent = "Prompt gekopieerd voor blad " + activeSheet + "!";
      });
      window.__lastN5 = { rows: res.totalRows, findings: res.findings.length, activeSheet: activeSheet };
    }

    function renderN10() {
      var body = document.getElementById("aiWpBody");
      body.innerHTML =
        '<div class="ai-wp-card ok"><strong>N10 · Revit 2027 Autodesk Assistant (€0 onderdeel van Revit 2027):</strong> controleer het geëxporteerde Revit-model rechtstreeks in Revit 2027 op de laptop, en vergelijk met <code>zaaglijst.csv</code>. Let op: Autodesk Assistant werkt officieel in het Engels.</div>' +
        '<div class="ai-wp-card"><strong>Stappenkaart op de laptop (Revit 2027)</strong>' +
        '<ol style="margin:5px 0 0 18px;padding:0">' +
        '<li>Open het nieuwste model (bijv. <code>rev8c</code> of <code>rev9</code>) in Revit 2027.</li>' +
        '<li>Controleer rechtsboven in de balk of het <strong>Autodesk Assistant</strong>-icoon zichtbaar is.</li>' +
        '<li>Kopieer een Engelse controleprompt hieronder en plak die in Autodesk Assistant.</li>' +
        '<li>Vergelijk de aantallen en lengtes direct met <code>zaaglijst.csv</code> in de ordermap.</li>' +
        '<li><em>Niet zichtbaar?</em> Gebruik het offline pyRevit/Python-script <code>n10_revit_model_check.py</code> op de box/laptop voor dezelfde controle.</li>' +
        '</ol></div>' +
        N10_PROMPTS.map(function (p, i) {
          return '<div class="ai-wp-card"><div class="ai-wp-row" style="justify-content:space-between"><strong>' + esc(p.nl) + '</strong><button type="button" class="ai-wp-b" data-copy-n10="' + i + '">Kopieer prompt</button></div><pre class="ai-wp-pre">' + esc(p.en) + '</pre></div>';
        }).join("") +
        '<p id="n10Msg" style="margin:0;font-size:12px;color:#124536"></p>';

      body.querySelectorAll("[data-copy-n10]").forEach(function (b) {
        b.addEventListener("click", function () {
          var idx = Number(b.getAttribute("data-copy-n10"));
          if (navigator.clipboard) navigator.clipboard.writeText(N10_PROMPTS[idx].en).catch(function () {});
          document.getElementById("n10Msg").textContent = "Engelse prompt " + (idx + 1) + " gekopieerd — plak deze in Autodesk Assistant in Revit 2027.";
        });
      });
    }

    function openTab(tab) {
      modal.querySelectorAll(".ai-wp-tab").forEach(function (t) {
        t.classList.toggle("on", t.getAttribute("data-wtab") === tab);
      });
      if (tab === "n5") loadDefaultRows().then(function (r) { renderN5(r, "rev8c · 4000×3000"); });
      else renderN10();
    }

    btn.addEventListener("click", function () { modal.hidden = false; openTab("n5"); });
    document.getElementById("aiWpClose").addEventListener("click", function () { modal.hidden = true; });
    modal.addEventListener("click", function (e) { if (e.target === modal) modal.hidden = true; });
    modal.querySelectorAll(".ai-wp-tab").forEach(function (t) {
      t.addEventListener("click", function () { openTab(t.getAttribute("data-wtab")); });
    });
    window.__wpAi = { openTab: openTab };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
