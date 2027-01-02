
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
          h += '<li class="pak-row' + (on ? " on" : "") + '"><span class="tick">' + (on ? "☑" : "☐") + "</span><span class="qty">" + esc(it.qty) + "</span><span>" + esc(it.label) + "</span></li>";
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
      '<div class="photo-head"><span class="photo-tag">Optioneel</span>' +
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
