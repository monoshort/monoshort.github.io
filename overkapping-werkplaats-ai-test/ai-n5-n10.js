/* Past inhoud zonder scrollen op het scherm: zo nodig verdeeld over pagina's met Vorige/Volgende. */
(function () {
  if (window.__fitPagerInit) return;
  window.__fitPagerInit = true;
  var style = document.createElement('style');
  style.textContent =
    '.fit-off{display:none!important}' +
    '.fit-nav{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:38px;padding:4px 12px;border-top:1px solid #e4dcd2;background:#faf8f4;font:600 12px/1.2 Outfit,system-ui,sans-serif;color:#14332c}' +
    '.fit-nav[hidden]{display:none!important}' +
    '.fit-nav button{height:30px;min-width:76px;padding:0 12px;border:1px solid #c9d5d0;border-radius:8px;background:#fff;color:#004d3f;font:600 12px/1 Outfit,system-ui,sans-serif;cursor:pointer}' +
    '.fit-nav button.fit-next{background:#004d3f;border-color:#004d3f;color:#fff}' +
    '.fit-nav button:disabled{visibility:hidden}' +
    '.fit-active>.ai-body,.fit-active>.ai-wp-body{flex:1 1 0!important}' +
    '.ai-dialog.fit-active,.ai-wp-dlg.fit-active{height:calc(100dvh - 16px)!important;height:calc(100vh - 16px)!important}' +
    '.fit-active>.ai-body,.fit-active>.ai-wp-body,#panel-scroll.fit-paged{overflow:hidden!important}';
  document.head.appendChild(style);

  var WRAP = '.ai-grid2,.ai-ctrl,.ai-parsed-list,.ai-chips,.ai-qa-log,.ai-wp-grid,.panel-body,#panel-more,#live-summary,.render-cta,.cta-row,.niels-block,.revit-ready,.ai-row,.ai-wp-row';
  var ATOM = '.ai-canvas-wrap,.ai-field,.ai-parsed-item,.ai-wp-crop,form,button,input,select,textarea,canvas,svg,img,video,label,summary,h1,h2,h3,h4,p,pre,.niels-row,.size-param,.choice-grid,.seg,.panel-head';

  function install(container, parent, getKey) {
    if (!container || container.__fit) return container && container.__fit;
    var nav = document.createElement('nav');
    nav.className = 'fit-nav';
    nav.hidden = true;
    nav.setAttribute('aria-label', 'Pagina’s');
    nav.innerHTML = '<button type="button" class="fit-prev">Vorige</button><span class="fit-count" aria-live="polite"></span><button type="button" class="fit-next">Volgende</button>';
    parent.insertBefore(nav, container.nextSibling);
    var prev = nav.querySelector('.fit-prev'), next = nav.querySelector('.fit-next'), count = nav.querySelector('.fit-count');
    var pages = [], units = [], groups = [], page = 0, timer = 0, lastKey = '', busy = false, firstNode = null;

    function visible() { return !!container.getClientRects().length; }
    function isOff(e) {
      if (e.hidden) return true;
      if (e.classList.contains('skip')) return true;
      if (e.classList.contains('fit-off')) return false;
      return getComputedStyle(e).display === 'none';
    }
    function clear() {
      container.querySelectorAll('.fit-off').forEach(function (e) { e.classList.remove('fit-off'); });
      container.classList.remove('fit-paged');
      parent.classList.remove('fit-active');
      nav.hidden = true;
      container.scrollTop = 0;
    }
    function overflows() {
      var cr = container.getBoundingClientRect();
      if (container.scrollHeight - container.clientHeight > 1 || container.scrollWidth - container.clientWidth > 1) return true;
      // Some children can overflow without increasing the scroll size when the parent clips.
      var pad = parseFloat(getComputedStyle(container).paddingBottom) || 0;
      var kids = container.children;
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i];
        if (k.classList.contains('fit-off') || !k.getClientRects().length) continue;
        var r = k.getBoundingClientRect();
        if (r.bottom > cr.bottom + 1 || r.right > cr.right + 1 || r.left < cr.left - 1) return true;
        if (k.clientHeight && k.scrollHeight - k.clientHeight > 1 && !/^(TEXTAREA|INPUT|SELECT)$/.test(k.tagName)) {
          var ov = getComputedStyle(k).overflowY;
          if (ov === 'auto' || ov === 'scroll' || ov === 'hidden' || ov === 'clip') {
            // Ignore purely decorative clipped crop containers only if nothing inside is interactive.
            if (!k.querySelector('.ai-wp-crop') && !k.classList.contains('ai-wp-crop')) {
               if (internalBad(k)) return true;
            } else if (internalBad(k)) return true;
          }
        }
      }
      return false;
    }
    function internalBad(root) {
      if (root.classList.contains('ai-wp-crop')) return false;
      var list = [root].concat(Array.prototype.slice.call(root.querySelectorAll('div,ul,ol,section,aside,details,table,tbody')));
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e.clientHeight || e.classList.contains('ai-wp-crop') || e.classList.contains('ai-canvas-wrap')) continue;
        var s = getComputedStyle(e);
        if (e.closest('.fit-off')) continue;
        if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight - e.clientHeight > 1) return true;
      }
      return false;
    }
    function splittable(e, avail) {
      if (e.matches(ATOM)) return false;
      if (!e.children.length) return false;
      if (e.matches(WRAP) || e.matches('ul,ol,table,tbody,thead')) {
        // Keep small button rows together.
        if (e.matches('.ai-row,.ai-wp-row') && e.getBoundingClientRect().height <= Math.min(110, avail * .6)) return false;
        return true;
      }
      if (e.tagName === 'DETAILS') return e.open;
      var h = e.getBoundingClientRect().height;
      if (e.tagName === 'DIV' && !e.className && !e.id) {
        if (e.querySelector('.ai-canvas-wrap,.ai-wp-crop') || e.children.length > 1) return true;
      }
      if (e.tagName === 'SECTION' || e.tagName === 'ASIDE') return true;
      return h > avail;
    }
    function collect(e, avail) {
      Array.prototype.forEach.call(e.children, function (c) {
        if (c === nav || isOff(c)) return;
        if (e.tagName === 'DETAILS' && !e.open && c.tagName !== 'SUMMARY') return;
        if (splittable(c, avail)) {
          var before = units.length;
          collect(c, avail);
          groups.push({ el: c, start: before, end: units.length });
        } else units.push(c);
      });
    }
    function show(list) {
      var set = new Set(list);
      units.forEach(function (u, i) { u.classList.toggle('fit-off', !set.has(i)); });
      // Hide empty wrappers; process deeper groups are irrelevant because each group is based on its unit range.
      groups.forEach(function (g) {
        var any = false;
        for (var i = g.start; i < g.end; i++) if (set.has(i)) { any = true; break; }
        g.el.classList.toggle('fit-off', !any);
      });
      container.scrollTop = 0;
    }
    function range(a, b) { var r = []; for (var i = a; i < b; i++) r.push(i); return r; }
    function render() {
      if (pages.length > 1) {
        page = Math.max(0, Math.min(page, pages.length - 1));
        show(pages[page]);
        prev.disabled = page === 0;
        next.disabled = page === pages.length - 1;
        count.textContent = (page + 1) + ' / ' + pages.length;
        prev.setAttribute('aria-label', 'Vorige pagina');
        next.setAttribute('aria-label', 'Volgende pagina');
      }
      obs.takeRecords();
    }
    function layout() {
      timer = 0;
      if (!visible() || busy) return;
      busy = true;
      obs.disconnect();
      try {
        var key = getKey ? getKey() : '';
        if (key !== lastKey) { page = 0; lastKey = key; }
        firstNode = container.firstElementChild;
        clear();
        pages = []; units = []; groups = [];
        if (!overflows()) return;

        parent.classList.add('fit-active');
        container.classList.add('fit-paged');
        nav.hidden = false;
        var avail = Math.max(100, container.clientHeight - 16);
        collect(container, avail);
        if (units.length < 2) { clear(); return; }

        var start = 0;
        while (start < units.length) {
          show(range(start, start + 1));
          var lo = start + 1;
          // Test all remaining first; often the last page fits immediately.
          if (start + 1 < units.length) {
            show(range(start, units.length));
            if (!overflows()) { pages.push(range(start, units.length)); break; }
            var hi = units.length;
            while (hi - lo > 1) {
              var mid = Math.floor((lo + hi) / 2);
              show(range(start, mid));
              if (overflows()) hi = mid; else lo = mid;
            }
          }
          // Avoid ending a page with a heading.
          if (lo < units.length && lo - start > 1 && /^(H1|H2|H3|H4|STRONG|SUMMARY)$/.test(units[lo - 1].tagName) && units[lo - 1].tagName !== 'SUMMARY') lo--;
          pages.push(range(start, lo));
          start = lo;
        }
        if (pages.length <= 1) {
          // Keep pagination controls hidden if everything actually fits on one page.
          pages = [];
          clear();
          return;
        }
        render();
      } finally {
        busy = false;
        observe();
      }
    }
    function schedule() {
      if (busy) return;
      if (!timer) timer = setTimeout(layout, 80);
    }
    var obs = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === 'attributes' && r.attributeName === 'class') {
          var now = (r.target.getAttribute('class') || '').replace(/\bfit-(off|paged)\b/g, '').replace(/\s+/g, ' ').trim();
          var old = (r.oldValue || '').replace(/\bfit-(off|paged)\b/g, '').replace(/\s+/g, ' ').trim();
          if (now === old) continue;
        }
        if (r.type === 'attributes' && r.attributeName === 'src') continue;
        schedule();
        break;
      }
    });
    function observe() {
      obs.observe(container, { childList: true, subtree: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: ['style', 'hidden', 'open', 'class'] });
    }
    prev.addEventListener('click', function () { if (page > 0) { page--; render(); } });
    next.addEventListener('click', function () { if (page < pages.length - 1) { page++; render(); } });
    container.addEventListener('toggle', function (e) {
      var d = e.target;
      if (d && d.tagName === 'DETAILS') {
        setTimeout(function () {
          layout();
          if (pages.length) {
            var sum = d.querySelector('summary');
            for (var p = 0; p < pages.length; p++) {
              if (pages[p].some(function (i) { return units[i] === d || units[i] === sum; })) { page = p; render(); break; }
            }
          }
        }, 0);
      }
    }, true);
    var lastSize = '';
    var ro = new ResizeObserver(function () {
      var p = parent.getBoundingClientRect();
      var s = Math.round(p.width) + 'x' + Math.round(window.innerWidth) + 'x' + Math.round(window.innerHeight);
      if (s !== lastSize) { lastSize = s; schedule(); }
    });
    ro.observe(parent);
    window.addEventListener('resize', schedule);
    container.addEventListener('load', schedule, true);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    var api = {
      layout: layout,
      schedule: schedule,
      reset: function () { page = 0; schedule(); },
      last: function () { layout(); if (pages.length) { page = pages.length - 1; render(); } },
      pages: function () { return pages.length; },
      page: function () { return page; }
    };
    container.__fit = api;
    observe();
    schedule();
    return api;
  }
  window.fitPager = install;
})();

/* N5 (zaaglijstcontrole) & model- en tekeningcontrole */
(function () {
  "use strict";

  var ALL_SHEETS = (window.WT_MANIFEST && window.WT_MANIFEST.bladen && window.WT_MANIFEST.bladen.length)
    ? window.WT_MANIFEST.bladen.map(function (b) { return b.code; })
    : ["W-01","W-02","W-03","W-04","W-05","W-06","W-07","W-08","W-09","D-01","D-02","D-03","D-04","D-05","E-01","E-02","E-03","E-04","M-01","Z-01","Z-02","Z-03","Z-04"];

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
      findings.push({ sev: "info", blad: "W-10", titel: pasplanken + " pasplank(en) met schulpwerk gevonden", tekst: "Controleer de exacte werkende breedte en veerkant-schulpmaat op blad D-05 vóór het zagen." });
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
    css += "\n.ai-wp-modal{padding:8px}\n.ai-wp-dlg{width:min(1100px,100%);max-height:calc(100vh - 16px)}\n.ai-wp-body,.ai-wp-tabs{overflow:hidden}\n.ai-wp-body>*{flex-shrink:0;min-width:0}\n.ai-wp-grid>*{min-width:0}\n.ai-wp-crop{aspect-ratio:auto;height:330px;display:flex;align-items:center;justify-content:center}\n.ai-wp-crop img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}\n.ai-wp-crop svg{display:none}\n.ai-wp-b{white-space:normal;height:auto;min-height:30px;padding-top:4px;padding-bottom:4px;max-width:100%}\n#n5SheetSel{max-width:100%}\n.ai-wp-card{overflow-wrap:anywhere}\n@media(max-height:650px){.ai-wp-crop{height:250px}}\n@media(max-width:600px){\n .ai-wp-crop{height:240px}\n .ai-wp-head{padding:7px 10px}\n .ai-wp-head h2{font-size:14px}\n .ai-wp-body{padding:8px 10px;gap:6px}\n .ai-wp-tabs{padding:4px 6px 0}\n .topbar{gap:5px}\n .topbar .brand{min-width:0;flex:1 1 auto}\n .topbar .brand-text strong{white-space:normal;font-size:12px;line-height:1.15}\n .topbar .brand-sub{display:none}\n .top-right{gap:4px}\n .top-right .order-chip{display:none}\n .ai-wp-btn{height:30px;padding:0 7px;font-size:11.5px}\n}\n";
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
    btn.textContent = "Controle";
    topRight.insertBefore(btn, topRight.firstChild);

    var modal = document.createElement("div");
    modal.className = "ai-wp-modal";
    modal.id = "aiWpModal";
    modal.hidden = true;
    modal.innerHTML =
      '<div class="ai-wp-dlg" role="dialog" aria-modal="true" aria-labelledby="aiWpTitle">' +
      '<header class="ai-wp-head"><h2 id="aiWpTitle">Controle vóór productie</h2><button type="button" class="ai-wp-b" id="aiWpClose">Sluiten ✕</button></header>' +
      '<div class="ai-wp-tabs"><button type="button" class="ai-wp-tab on" data-wtab="n5">Zaaglijst &amp; bladen</button><button type="button" class="ai-wp-tab" data-wtab="n10">Model &amp; tekeningen controle</button></div>' +
      '<div class="ai-wp-body" id="aiWpBody"></div>' +
      '</div>';
    document.body.appendChild(modal);

    var cachedRows = null;
    var activeSheet = ALL_SHEETS.indexOf("Z-01") >= 0 ? "Z-01" : ALL_SHEETS[0];
    var zoomed = false;

    function loadDefaultRows() {
      if (cachedRows) return Promise.resolve(cachedRows);
      if (window.WT_DATA && window.WT_DATA.zaaglijst) {
        cachedRows = window.WT_DATA.zaaglijst.map(function (r, i) {
          return { nr: i + 1, groep: r[0], onderdeel: r[1], dikte: r[2], breedte: r[3], lengte: Number(r[4]) || 0, aantal: Number(r[5]) || 0, totaal: Number(r[6]) || 0, partIds: r[7], materiaal: r[8], blad: r[9] || "", uiteinden: r[10] || "" };
        });
        return Promise.resolve(cachedRows);
      }
      return Promise.resolve([]);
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
        '<div class="ai-wp-crop"><img id="n5SheetImg" src="' + ('werktekeningen/png/' + activeSheet + '.png') + '" alt="Uitsnede blad ' + activeSheet + '" style="transform:' + (zoomed ? "scale(2.1)" : "scale(1)") + '"></div>' +
        '<div class="ai-wp-card"><strong>Gekoppelde zaagregels op ' + activeSheet + ' (' + sheetRows.length + '):</strong>' +
        (sheetRows.length
          ? '<ul style="margin:5px 0 0 16px;padding:0">' + sheetRows.map(function (r) {
              return '<li>' + esc(r.onderdeel) + ' · <b>' + r.aantal + '×</b> ' + (r.lengte ? r.lengte + ' mm' : '') + ' (' + esc(r.materiaal) + ')</li>';
            }).join("")  + '</ul>'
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
      var W = window.WT_MANIFEST || {};
      var R = W.rapport || {}, I = R.ifc || {}, D = R.dxf || {}, S = R.samenvatting || {}, C = W.controle || {};
      var ontbreekt = "niet beschikbaar";
      function val(v, suffix) { return v === null || v === undefined ? ontbreekt : esc(v) + (suffix || ""); }
      function nl(v) { return v === null || v === undefined ? ontbreekt : esc(String(v).replace(".", ",")); }
      function tabel(titel, regels) {
        return '<div class="ai-wp-card mc-card"><strong class="mc-title">' + esc(titel) + '</strong><table class="mc-table"><tbody>' +
          regels.map(function (r) {
            var st = r[2] === true ? "ok" : r[2] === false ? "let" : "";
            var mark = r[2] === true ? "✓" : r[2] === false ? "!" : "–";
            return '<tr><th scope="row">' + esc(r[0]) + '</th><td>' + r[1] + '</td><td class="mc-st ' + st + '" aria-label="' + (st === "ok" ? "in orde" : st === "let" ? "aandacht nodig" : "niet beschikbaar") + '">' + mark + '</td></tr>';
          }).join("") + '</tbody></table></div>';
      }
      function nul(v) { return v === null || v === undefined ? null : Number(v) === 0; }
      function ja(v) { return v === true ? true : v === false ? false : null; }
      var rond = C.afrondingen || [], afw = C.afwijkingen || [], open = W.tekeningverschillen || [];
      var intro = '<div class="ai-wp-card mc-intro">' +
        '<span><strong>Automatische controle van generator ' + esc(W.ronde || "") + '</strong> · ' + esc(W.datum || "") +
        '<br>Het IFC-model van de tekeningen is teruggelezen; de modelonderdelen en de zaaglijstbladen zijn vergeleken met de zaaglijst in de app.' + (C.register != null ? ' Basis: onderdelenregister (' + esc(C.register) + ' onderdelen), ook vergeleken met ' + esc(C.csv_regels) + ' regels van de zaaglijst-CSV.' : '') + ' Bron: ' + esc(R.bestand || "controlerapport") + '.</span>' +
        '<span class="ai-wp-row">' +
        (W.ifc ? '<a class="ai-wp-b" href="' + esc(W.ifc) + '" download>IFC-model downloaden</a>' : '') +
        (R.bestand ? '<a class="ai-wp-b" href="werktekeningen/rapport.json" target="_blank" rel="noopener">Controlerapport</a>' : '') +
        '</span></div>';
      var model = tabel("IFC-model en zaaglijst", [
        ["IFC-model", val(I.schema) + " · " + val(I.ifc_elements_readback, " onderdelen teruggelezen"), I.created_elements == null ? null : I.created_elements === I.ifc_elements_readback],
        ["Validatie IFC", val(I.validation_errors, " fouten"), nul(I.validation_errors)],
        ["Model ↔ zaaglijst generator", I.exact_match == null ? ontbreekt : (I.exact_match ? "Gelijk" : "Verschillend") + " · " + val(I.zaaglijst_total_qty, " stuks"), ja(I.exact_match)],
        ["App ↔ IFC", val(C.app, " onderdelen in de app") + " / " + val(C.ifc, " in IFC"), C.app == null || C.ifc == null ? null : C.app === C.ifc && !afw.length],
        ["App ↔ zaaglijstbladen", val(C.z_regels, " regels op ") + val(C.z_bladen, " Z-bladen") + " · " + (C.afwijkingen ? afw.length + " afwijkingen" : ontbreekt), C.afwijkingen ? !afw.length : null],
        ["DXF", val(D.entities, " entiteiten") + " · " + val(D.audit_errors, " auditfouten"), nul(D.audit_errors)]
      ]);
      var sheets = tabel("Tekeningen", [
        ["Bladen", val(R.bladen, " bladen") + (R.dpi ? " · " + val(R.dpi, " dpi PNG en PDF") : ""), R.bladen == null ? null : R.bladen === (W.bladen || []).length],
        ["Overlappende teksten", val(S.total_overlaps), nul(S.total_overlaps)],
        ["Buiten het kader", val(S.total_out_of_frame), nul(S.total_out_of_frame)],
        ["Afgekapte teksten", val(S.total_truncated), nul(S.total_truncated)],
        ["Kleinste zichtbare tekst", nl(R.kleinste_tekst_mm) + (R.kleinste_tekst_mm == null ? "" : " mm (minimaal 2,5 mm)"), ja(S.all_min_cap_ok)],
        ["Schaal en labels", "Schaal: " + (S.all_scales_ok == null ? ontbreekt : S.all_scales_ok ? "in orde" : "aandacht nodig") + " · labels: " + (S.all_labels_ok == null ? ontbreekt : S.all_labels_ok ? "in orde" : "aandacht nodig"), S.all_scales_ok == null || S.all_labels_ok == null ? null : !!(S.all_scales_ok && S.all_labels_ok)],
        ["Automatische vergelijking tussen bladen", val(R.cross_sheet_errors, " fouten"), nul(R.cross_sheet_errors)],
        ["Botsingen elektra", val(R.elektra_botsingen), nul(R.elektra_botsingen)]
      ]);
      var aandacht = "";
      var groepen = {};
      open.forEach(function (t) {
        var code = t.split(" ")[0];
        var rest = t.slice(code.length + 1).replace(/, \d+ st; app\/IFC/, "; app/IFC").replace(/, \d+ st$/, "");
        if (!groepen[code]) groepen[code] = [];
        groepen[code].push(rest);
      });
      // Per blad samenvatten: alle verschillen blijven leesbaar onder de tabel.
      var perBlad = Object.keys(groepen).map(function (c) {
        return c + ": " + groepen[c].map(function (t) {
          return t.replace(/blad (.+?); app\/IFC (.+)/, "$1 → $2");
        }).join(" · ");
      });
      if (afw.length || open.length || rond.length) {
        aandacht = '<div class="ai-wp-card warn mc-card"><strong class="mc-title">Nog nalopen vóór productie <span style="font-weight:400;color:#374942">· afmetingen: tekening → IFC/zaaglijst</span></strong>' +
          '<ul class="mc-list">' + afw.concat(perBlad).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") +
          (rond.length ? '<li>Op de Z-bladen zijn ' + rond.length + ' maten afgerond op hele millimeters; de app en het IFC-model gebruiken de exacte maat.</li>' : '') +
          '</ul></div>';
      }
      var revit = W.revit_versie || R.revit_versie || "";
      var extra = revit ? '<div class="ai-wp-card"><strong>Controle in Revit ' + esc(revit) + '</strong><br>Open het IFC-model in Revit ' + esc(revit) + ' en vergelijk de aantallen en maten met de zaaglijst.</div>' : '';
      body.innerHTML = intro + '<div class="mc-grid">' + model + sheets + '</div>' + aandacht + extra;
    }

    function openTab(tab) {
      modal.querySelectorAll(".ai-wp-tab").forEach(function (t) {
        t.classList.toggle("on", t.getAttribute("data-wtab") === tab);
      });
      if (tab === "n5") loadDefaultRows().then(function (r) { renderN5(r, "generator " + ((window.WT_MANIFEST && window.WT_MANIFEST.ronde) || "r1") + " · 4000×3000"); });
      else renderN10();
    }

    btn.addEventListener("click", function () { modal.hidden = false; openTab("n5"); });
    document.getElementById("aiWpClose").addEventListener("click", function () { modal.hidden = true; });
    modal.addEventListener("click", function (e) { if (e.target === modal) modal.hidden = true; });
    modal.querySelectorAll(".ai-wp-tab").forEach(function (t) {
      t.addEventListener("click", function () { openTab(t.getAttribute("data-wtab")); });
    });
    window.__wpAi = { openTab: openTab };
    window.fitPager(document.getElementById("aiWpBody"), modal.querySelector(".ai-wp-dlg"), function () {
      var t = modal.querySelector(".ai-wp-tab.on");
      return (modal.hidden ? "closed" : "open") + (t ? t.getAttribute("data-wtab") : "");
    });

  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
