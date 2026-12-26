// Steuerung: öffnen, Seiten wechseln, Klicks, speichern, sperren. Klartext lebt nur im Arbeitsspeicher dieser Seite.
(function () {
  "use strict";
  const B = window.BAU, H = window.HILFE, Z = window.ZEICHEN, T = window.TRESOR, A = window.ANSICHTEN, E = window.EINGABEN, L = window.LANDKARTE, REGELN = window.REGELN, P = window.PLATZ;
  const { S, NB, t, $, $$, BREIT, RUHIG, objekt, statusName, jpeg, zeichneLagen, beobachte } = B;
  const wurzel = document.documentElement, app = $("#app"), schauer = $("#betrachter"), blatt = $("#blatt"), wolke = $("#wolke");
  const SPERRE = 10 * 60e3, PAUSE = 12 * 36e5; // sperrt nach zehn Minuten ohne Eingabe. Öffnen binnen zwölf Stunden zählt als dasselbe Mal.
  const kopie = w => structuredClone(w), gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b), sanft = () => (RUHIG.matches ? "auto" : "smooth");
  const vonHtml = h => { const v = document.createElement("template"); v.innerHTML = h.trim(); return v.content.firstElementChild; };
  const aktuell = () => objekt(S.jetzt.objekt);

  // ---------- Daten ----------
  let roh = null, rest = null; // rest: Ungespeichertes, das beim Sperren verschlüsselt im Speicher bleibt
  const basis = {}, offen = new Set(); // Stand beim letzten Lesen oder Speichern, und welche Datei seither geändert ist
  const hole = n => (n === "notizen" ? S.notizen : S.einst), setze = (n, w) => { if (n === "notizen") S.notizen = w; else S.einst = w; };
  const geformt = (n, w) => (n === "notizen" ? { objekte: {}, ...w } : REGELN.einstellungenVon(w));
  function rechne() {
    const D = S.D = REGELN.aufbereiten({ heute: H.iso(new Date()), edikte: roh.edikte, akten: roh.akten, einstellungen: S.einst, notizen: S.notizen });
    S.nach = new Map([...D.objekte, ...D.weit].map(o => [o.id, o]));
    S.neu = new Set(D.aenderungen.filter(a => a.art === "neu").map(a => a.id));
    if (S.profil && !D.profil[S.profil]) S.profil = null;
  }

  // ---------- Speichern ----------
  const STAND = { offen: ["Nicht gespeichert", "Speichern"], laeuft: ["Wird gespeichert …"], fertig: ["Gespeichert"], ...P.STAND };
  let stand = "", uhr = 0, ruhe = 0, kette = Promise.resolve(), versuche = 0, gemeldet = false;
  function zeigStand(neu = stand) {
    stand = neu; clearTimeout(ruhe); if (stand === "fertig") ruhe = setTimeout(() => zeigStand(""), 2500);
    const leiste = $("#speichern"), leise = !leiste && (stand === "laeuft" || (stand === "fertig" && gemeldet)), [text, knopf] = (!leise && STAND[stand]) || []; // am iPhone schwebt die Meldung über dem Inhalt, dort nur einmal
    const html = text ? `${Z(stand === "fertig" ? "erledigt" : stand === "laeuft" ? "sichern" : "ungeklaert")}<span>${text}</span>${knopf ? `<button type="button" data-tu="speichern">${knopf}</button>` : ""}` : ""; if (stand === "fertig") gemeldet = true;
    for (const e of [leiste, wolke]) if (e) { const soll = e === (leiste || wolke) ? html : ""; if (e.dataset.stand !== stand + !!soll) { e.dataset.stand = stand + !!soll; e.innerHTML = soll; } }
  }
  function plane(ms = 900) {
    clearTimeout(uhr); if (!offen.size) return;
    if (T.schreibbar()) uhr = setTimeout(speichere, ms); else zeigStand(T.kann() ? "offen" : "gehtnicht");
  }
  // f ändert Notizen oder Einstellungen. Alles gilt sofort, geschrieben wird kurz danach.
  function aendern(name, f, nurMerken) {
    f(hole(name)); offen.add(name); if (!nurMerken) { rechne(); leisteNeu(); } plane();
  }
  const speichere = () => (kette = kette.then(async () => {
    clearTimeout(uhr); if (!offen.size || !T.schreibbar()) return;
    zeigStand("laeuft"); let fremd = false;
    try {
      for (const n of [...offen]) {
        const mein = kopie(hole(n)); let dort = null;
        try { const w = await T.frisch(n); dort = w && geformt(n, w); } catch { /* Datei beschädigt: meine Fassung ersetzt sie, die vorige bleibt als Sicherung */ }
        const neu = dort ? H.mische(basis[n], mein, dort) : mein; offen.delete(n);
        try { await T.schreiben(n, neu); } catch (f) { offen.add(n); throw f; }
        if (!S.D) return; // inzwischen gesperrt
        basis[n] = kopie(neu); if (!gleich(neu, mein)) fremd = true;
        setze(n, H.mische(mein, hole(n), neu)); // was während des Schreibens dazukam, bleibt und folgt gleich nach
        if (!gleich(hole(n), basis[n])) offen.add(n);
      }
      versuche = 0; if (fremd) { rechne(); neuzeichnen(); } if (offen.size) plane(); else zeigStand("fertig");
    } catch { if (++versuche < 3) { uhr = setTimeout(speichere, 1500); } else { versuche = 0; zeigStand("fehler"); } }
  }));
  async function verbinden() { const gut = await P.verbinden(frage); if (gut) plane(0); return gut; }

  // ---------- Rückfrage ----------
  let antwort = null;
  function frage({ titel, text, ja, nein = "", rot = false }) {
    antwort?.(false); const vorher = document.activeElement;
    blatt.innerHTML = `<h2 id="bl-titel">${titel}</h2><p id="bl-text">${text}</p><div class="bl-knoepfe">${nein ? `<button type="button" class="knopf" data-tu="blatt-nein"${rot ? " autofocus" : ""}>${nein}</button>` : ""}<button type="button" class="knopf ${rot ? "rot" : "voll"}" data-tu="blatt-ja"${rot && nein ? "" : " autofocus"}>${ja}</button></div>`;
    blatt.showModal();
    return new Promise(r => { antwort = w => { antwort = null; blatt.close(); blatt.innerHTML = ""; if (vorher?.isConnected) vorher.focus({ preventScroll: true }); r(w); }; });
  }
  blatt.addEventListener("cancel", e => { e.preventDefault(); antwort?.(false); });

  // ---------- Sperrbildschirm ----------
  // Das Erkennungszeichen ist ein leeres Preisband, ohne Zahl und ohne Bezug zu einem Objekt
  const MARKE = `<span class="sp-marke" aria-hidden="true"><span class="band"><span class="bd-skala"><i class="bd-teil bd-spur anfang" style="--von:0%;--bis:45%;--voll:100%"></i><i class="bd-teil bd-ziel ende" style="--von:55%;--bis:0%;--voll:42%"></i><i class="bd-strich" style="left:55%"></i><i class="bd-punkt" style="left:74%"></i></span></span></span>`;
  const satz = (w, s) => { const p = $(".fehlersatz", w); p.innerHTML = s ? `${Z("ungeklaert")}<span>${s}</span>` : ""; p.hidden = !s; };
  function zeigeSperre(hinweis = "") {
    app.className = "sperre"; app.dataset.ansicht = "sperre"; setzeModus();
    app.innerHTML = `<main id="inhalt"><form autocomplete="${P.passfeld ? "on" : "off"}" novalidate data-form="oeffnen">${MARKE}<h1>${P.name}</h1>${P.sperreOben?.() || ""}${hinweis ? `<p class="sp-hinweis">${hinweis}</p>` : ""}
      ${P.passfeld ? `<input type="text" class="nur-vorlesen" autocomplete="username" value="${P.name}" tabindex="-1" aria-hidden="true" readonly>` : ""}<label class="nur-vorlesen" for="passwort">Passphrase</label><span class="passfeld"><input id="passwort" type="password" placeholder="Passphrase" maxlength="200" autocomplete="${P.passfeld || "off"}" spellcheck="false" writingsuggestions="false" autocorrect="off" autocapitalize="off" data-ms-editor="false" aria-describedby="sp-fehler"><button type="button" data-tu="zeigen" aria-pressed="false">Anzeigen</button></span>
      <p class="fehlersatz" id="sp-fehler" role="alert" hidden></p><button type="submit" class="haupt">Öffnen</button>${P.sperreUnten?.() || ""}</form></main>`;
    if (!P.passfeld) $("#passwort").focus(); // am iPhone ginge sonst gleich die Tastatur auf
  }
  function zeigeOhneDaten({ titel, text, mehr }) {
    app.className = "sperre"; app.dataset.ansicht = "sperre"; setzeModus();
    app.innerHTML = `<main id="inhalt"><div class="sp-leer">${MARKE}<h1>${titel}</h1>${text ? `<p>${text}</p>` : ""}${mehr || `<button type="button" class="haupt" data-tu="neuladen">Noch einmal prüfen</button>`}</div></main>`;
  }
  async function oeffnen(f) {
    const feld = $("#passwort", f), k = $(".haupt", f); if (!feld.value.trim()) return feld.focus();
    const zu = s => { satz(f, s); k.disabled = false; k.textContent = "Öffnen"; feld.toggleAttribute("aria-invalid", true); feld.focus(); };
    k.disabled = true; k.textContent = "Wird geöffnet …"; satz(f, "");
    try { await T.oeffnen(feld.value, s => { k.textContent = s; }, frage); } catch (x) { return zu(x instanceof T.FalschePassphrase ? "Diese Passphrase stimmt nicht." : P.schluesselFehler(x)); }
    try { await lade(); feld.value = ""; wach(); }
    catch (x) { T.schliessen(); leere(); zeigeSperre(); zu(x instanceof T.Beschaedigt ? P.dateiFehler(t(x.message)) : "Die Daten ließen sich nicht lesen."); }
  }
  async function lade() {
    T.ausSicherung.length = 0;
    const edikte = await T.lesen("edikte"), akten = await T.lesen("akten");
    if (!edikte) { T.schliessen(); return zeigeOhneDaten(P.ohneEdikte); }
    await P.vorher?.();
    roh = { edikte, akten: akten || {} };
    for (const n of ["einstellungen", "notizen"]) { basis[n] = geformt(n, await T.lesen(n)); setze(n, kopie(basis[n])); }
    if (rest) { // Änderungen von vor dem Sperren
      for (const [n, r] of Object.entries(rest)) { const [alt, mein] = await Promise.all([r.alt, r.mein].map(x => T.auspacken(n, T.ausText(n, x)))); setze(n, H.mische(alt, mein, basis[n])); offen.add(n); }
      rest = null;
    }
    // „Neu“ zählt ab dem letzten Öffnen. Das allein löst kein Speichern aus, es wird beim nächsten Speichern mitgeschrieben.
    const d = new Date(), z = n => String(n).padStart(2, "0"), jetzt = `${H.iso(d)}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`, n = S.notizen;
    if (!n.gesehen || d - new Date(n.gesehen) > PAUSE) { if (n.gesehen) n.davor = n.gesehen; n.gesehen = jetzt; }
    S.ausSicherung = [...T.ausSicherung]; rechne(); setzeModus();
    wege = []; stelle = 0; trage({ basis: "heute", objekt: null, seite: null }, "statt"); zeige(); plane();
  }
  function leere() { // Nichts vom Inhalt bleibt auf der Seite oder in Variablen
    clearTimeout(uhr); antwort?.(false); if (schauer.open) schauer.close(); schauer.innerHTML = blatt.innerHTML = ""; app.innerHTML = ""; L.vergiss();
    roh = null; delete basis.notizen; delete basis.einstellungen; offen.clear(); wege = []; stelle = 0; gebaut = "";
    Object.assign(S, { D: null, nach: new Map(), neu: new Set(), einst: null, notizen: null, bilder: new Map(), profil: null, sicht: "termine", alsKarte: false, nurVorgemerkt: false, offen: new Set(), gewaehlt: null, ausSicherung: [], jetzt: { basis: "heute", objekt: null, seite: null } }); zeigStand("");
  }
  let sperrt = false;
  async function sperren(vonSelbst) {
    if (sperrt || !T.offen()) return; sperrt = true; app.inert = true;
    if (offen.size && T.schreibbar()) { try { await Promise.race([speichere(), new Promise(r => setTimeout(r, 6000))]); } catch { /* bleibt unten verschlüsselt im Speicher */ } }
    if (offen.size) { rest = {}; for (const n of offen) rest[n] = { alt: await T.einpacken(n, basis[n]), mein: await T.einpacken(n, hole(n)) }; }
    T.schliessen(); app.inert = false;
    if (!rest) return location.reload(); // am gründlichsten: Die Seite beginnt von vorne
    leere(); sperrt = false; zeigeSperre(`${vonSelbst ? "Gesperrt nach zehn Minuten ohne Eingabe. " : ""}Eine Änderung ist noch nicht gespeichert. Sie wartet hier verschlüsselt, solange diese Seite offen bleibt.`);
  }
  let letzte = Date.now(), bewegt = 0; const wach = () => { letzte = Date.now(); }, pruefeZeit = () => { if (T.offen() && Date.now() - letzte > SPERRE) sperren(true); };
  for (const n of ["pointerdown", "keydown", "wheel", "touchmove", "scroll"]) addEventListener(n, () => { pruefeZeit(); wach(); }, { passive: true, capture: true });
  addEventListener("pointermove", e => { if (e.timeStamp - bewegt > 1000) { bewegt = e.timeStamp; pruefeZeit(); wach(); } }, { passive: true, capture: true });
  setInterval(pruefeZeit, 15e3);
  addEventListener("beforeunload", e => { if (offen.size || rest) { e.preventDefault(); e.returnValue = ""; } });

  // ---------- Wege. Im Verlauf des Browsers steht nur eine Zahl, nie welches Objekt. ----------
  const SITZUNG = crypto.getRandomValues(new Uint32Array(1))[0];
  let wege = [], stelle = 0;
  const rollend = () => $$("[data-rollt]", app);
  function merke() { const w = wege[stelle]; if (w) w.rollen = { seite: scrollY, teile: Object.fromEntries(rollend().map(e => [e.dataset.rollt, e.scrollTop])) }; }
  function trage(neu, art) {
    merke(); S.jetzt = neu;
    if (art === "statt" || !wege.length) { wege[stelle] = { ...wege[stelle], jetzt: neu }; history.replaceState({ n: stelle, s: SITZUNG }, ""); }
    else { wege.length = ++stelle; wege.push({ jetzt: neu }); history.pushState({ n: stelle, s: SITZUNG }, ""); }
  }
  // ziel: „fristen“, „einstellungen/mieten“, am iPhone auch „objekt/rechnung“
  function geh(ziel, art = "") {
    const i = ziel.indexOf("/"), bereich = i < 0 ? ziel : ziel.slice(0, i), seite = i < 0 ? null : ziel.slice(i + 1);
    const neu = bereich === "objekt" ? { ...S.jetzt, seite } : { basis: bereich, objekt: BREIT.matches ? S.jetzt.objekt : null, seite };
    if (gleich(neu, S.jetzt)) return BREIT.matches ? rollend().forEach(e => { if (e.dataset.rollt === "seite") e.scrollTo({ top: 0, behavior: sanft() }); }) : scrollTo({ top: 0, behavior: sanft() });
    if (art === "zurueck" && wege[stelle - 1] && wege[stelle - 1].jetzt.basis === neu.basis && wege[stelle - 1].jetzt.seite === neu.seite) return history.back();
    trage(neu, art === "zurueck" ? "statt" : art); zeige();
  }
  function oeffneObjekt(id) {
    if (!objekt(id)) return;
    if (!BREIT.matches) { trage({ ...S.jetzt, objekt: id, seite: null }); return zeige(); }
    const da = A.mitTreffern(); if (da && id === S.jetzt.objekt) return;
    trage({ basis: da ? S.jetzt.basis : "heute", objekt: id, seite: null }, da ? "statt" : ""); zeige(da ? "bleib" : ""); L.zeige(aktuell());
  }
  function zurueck() {
    if (stelle > 0) return history.back();
    const { basis: b, objekt: o, seite } = S.jetzt; trage(seite ? { ...S.jetzt, seite: null } : o && !BREIT.matches ? { basis: b, objekt: null, seite: null } : { basis: "heute", objekt: o, seite: null }, "statt"); zeige();
  }
  addEventListener("popstate", e => {
    if (!S.D) return; const n = e.state?.s === SITZUNG ? e.state.n : -1;
    if (!wege[n]) return history.replaceState({ n: stelle, s: SITZUNG }, ""); // Eintrag von vor dem letzten Sperren
    merke(); stelle = n; S.jetzt = { ...wege[n].jetzt }; zeige("zurueck");
  });

  // ---------- Zeigen ----------
  // wie: "" neu, "zurueck" an dieselbe Stelle, "bleib" nur die Auswahl hat sich geändert
  function zeige(wie = "") { antwort?.(false); if (schauer.open) schauer.close(); BREIT.matches ? zeigePC(wie) : zeigeHandy(wie); zeigStand(); themenfarbe(); }
  function nachBau(w) {
    heiss = ""; zeichneLagen(w); $$("[data-karte]", w).forEach(k => beobachte(k, L.zeichne)); fotoKnoepfe(w);
    $$("img[data-gross]", w).forEach(async b => { const [nr, i] = b.dataset.gross.split("|").map(Number), l = await bilder(nr); if (b.isConnected && l?.gross[i]) b.src = jpeg(l.gross[i]); });
  }
  function neuzeichnen() {
    if (!S.D) return; merke(); const fokus = fokusMerken(), roll = $(".ob-roll", app)?.scrollTop; gebaut = ""; zeige("zurueck");
    if (roll) $(".ob-roll", app).scrollTop = roll; fokus();
  }
  // Nach dem Neuzeichnen liegt der Fokus wieder dort, wo er war
  function fokusMerken() {
    const a = document.activeElement; if (!a || !app.contains(a)) return () => {};
    const d = a.dataset, q = k => (d[k] === undefined ? "" : `[data-${k}="${CSS.escape(d[k])}"]`), wahl = d.tu ? q("tu") + q("wert") : ["geh", "feld", "miete", "ertrag", "notiz", "suche"].map(q).find(Boolean) || (d.obj ? `.${a.classList[0]}${q("obj")}` : a.id ? `#${CSS.escape(a.id)}` : ""), nr = wahl ? $$(wahl, app).indexOf(a) : -1;
    return () => { if (app.contains(document.activeElement)) return; const l = wahl ? $$(wahl, app) : []; (l[nr] || l[0] || $("#inhalt"))?.focus({ preventScroll: true }); };
  }

  // iPhone: eine Seite nach der anderen
  function zeigeHandy(wie) {
    if (S.jetzt.objekt && !objekt(S.jetzt.objekt)) S.jetzt = { ...S.jetzt, objekt: null, seite: null };
    const { basis: b, seite } = S.jetzt, o = aktuell(), einst = b === "einstellungen", unter = o ? A.UNTERSEITEN[seite] : einst && seite, karte = !o && b === "treffer" && S.alsKarte, titel = o ? (unter ? unter[0] : o.adresse) : einst ? E.titel(seite) : A.TITEL[b];
    const knopf = o || unter ? "" : b === "heute" ? `<button type="button" class="rund glas" data-geh="einstellungen" aria-label="Einstellungen">${Z("zahnrad")}</button>` : einst ? A.rund("zurueck", "Einstellungen schließen", "zu") : b === "treffer" ? A.rund("ansicht", karte ? "Als Liste zeigen" : "Auf der Karte zeigen", karte ? "liste" : "karte") : "";
    app.className = "handy"; app.dataset.ansicht = o ? "objekt" : karte ? "karte" : b;
    app.innerHTML = `<div class="kopfleiste"><p aria-hidden="true">${t(titel)}</p>${knopf}</div><main id="inhalt" tabindex="-1" aria-label="${t(titel)}">${o ? (unter ? A.objektUnterseite(o, seite) : A.objektblatt(o)) : einst ? E.einstellungen(seite) : A.bereich[b]()}</main>
      ${o || unter ? `<div class="fussleiste">${A.rund("zurueck", "Zurück", "links")}${unter ? "" : A.statusWahl(o, "glas")}</div>`
        : `<nav class="tableiste glas" aria-label="Bereiche">${A.BEREICHE.map(([id, n]) => `<a href="#" data-geh="${id}"${id === b || (einst && id === "heute") ? ' aria-current="page"' : ""}>${Z(id, "", A.tagZeichen())}<span>${n}</span></a>`).join("")}</nav>`}`;
    app.classList.toggle("bewegt", wie === "" && stelle > 0 && !!(o || unter)); nachBau(app); if (o) ladeBilder(o, app); wahlZeigen();
    scrollTo(0, (wie && wege[stelle].rollen?.seite) || 0); kopfStand(); if (stelle || wie) $("#inhalt").focus({ preventScroll: true });
  }
  // Das gewählte Suchprofil steht immer ganz im Bild
  function wahlZeigen(weich) {
    const w = $(".wahl", app), k = w && $('[aria-pressed="true"]', w); if (!k) return;
    const a = w.getBoundingClientRect(), b = k.getBoundingClientRect(); w.scrollBy({ left: b.left + b.width / 2 - a.left - a.width / 2, behavior: weich ? sanft() : "auto" });
  }
  // Der kleine Titel erscheint, sobald der große unter der Kopfzeile verschwindet
  function kopfStand() { const l = $(".kopfleiste", app); if (l) l.classList.toggle("rollt", app.dataset.ansicht !== "karte" && $("h1", app).getBoundingClientRect().bottom < l.offsetHeight - 37); }

  // PC: Seitenleiste, Bereich und Objekt nebeneinander
  let gebaut = "", heiss = "";
  function zeigePC(wie) {
    const b = S.jetzt.basis, mit = A.mitTreffern(); if (!objekt(S.jetzt.objekt)) S.jetzt.objekt = null; if (mit) S.jetzt.seite = null;
    if (mit && !S.jetzt.objekt) S.jetzt.objekt = (A.reihenfolge()[0] || S.D.objekte[0])?.id || null;
    const o = aktuell(), schluessel = [b, S.jetzt.seite, S.profil, S.sicht, S.nurVorgemerkt].join("|");
    if (gebaut !== schluessel || !app.classList.contains("fenster")) {
      const fokus = fokusMerken(); gebaut = schluessel; app.className = "fenster"; app.dataset.ansicht = b;
      app.innerHTML = `<nav class="seitenleiste" aria-label="Bereiche">${A.seitenleiste()}</nav><main id="inhalt" tabindex="-1">${b === "heute" ? `<section class="sp-liste" data-rollt="liste" aria-label="Treffer">${A.listenkopf()}<div id="liste">${A.trefferListe()}</div></section><section class="sp-mitte" aria-label="Überblick">${A.mitte()}</section>`
        : b === "treffer" ? `<section class="sp-treffer" aria-label="Vergleich"><h1 class="nur-vorlesen">Treffer vergleichen</h1>${A.vergleich()}</section>`
        : `<section class="sp-${b}" data-rollt="seite">${b === "einstellungen" ? E.einstellungen(S.jetzt.seite) : A.bereich[b]()}</section>`}${mit ? '<section class="sp-objekt" aria-label="Objekt"></section>' : ""}</main>`;
      const r = wie ? wege[stelle]?.rollen?.teile || {} : {}; rollend().forEach(e => { e.scrollTop = r[e.dataset.rollt] || 0; });
      nachBau(app); if (stelle || wie) fokus();
    }
    const feld = $(".sp-objekt", app); if (feld && feld.dataset.von !== (o?.id || "-")) baueBlatt(feld, o);
    waehle(S.jetzt.objekt, wie !== "zurueck");
  }
  let warteBild = 0;
  function baueBlatt(feld, o) {
    const fokus = fokusMerken(), schnell = !!feld.dataset.von; feld.dataset.von = o?.id || "-";
    feld.innerHTML = o ? `${A.objektLeiste(o)}<div class="ob-roll" tabindex="0" role="region" aria-label="Objekt, Inhalt">${A.objektblatt(o)}</div>` : `<div class="ob-leer">${Z("treffer")}<p>Hier steht das gewählte Objekt.</p></div>`;
    if (!o) return; nachBau(feld); fokus(); clearTimeout(warteBild); warteBild = setTimeout(() => ladeBilder(o, feld), schnell ? 120 : 0); // beim schnellen Blättern nicht jedes Mal alle Bilder öffnen
  }
  function leisteNeu() { const n = $(".seitenleiste", app); if (!n) return; const fokus = fokusMerken(); n.innerHTML = A.seitenleiste(); zeigStand(); fokus(); }
  const trifft = (e, id) => (e.dataset.obj ? e.dataset.obj === id : (e.dataset.objs || "").split(" ").includes(id)), marken = () => $$("[data-obj], [data-objs]", app);
  function waehle(id, rollen) {
    for (const e of marken()) {
      const an = !!id && trifft(e, id); e.classList.toggle("gewaehlt", an); if (!e.matches(".treffer, .vg-zeile")) continue;
      if (an) e.setAttribute("aria-current", "true"); else e.removeAttribute("aria-current"); if (an && rollen) e.scrollIntoView({ block: "nearest" });
    }
  }
  L.nachher = () => { const id = BREIT.matches ? S.jetzt.objekt : S.gewaehlt; $$(".nadel", app).forEach(e => e.classList.toggle("gewaehlt", !!id && trifft(e, id))); };
  function waehleNadel(id) { S.gewaehlt = id; L.nachher(); $(".kv-wahl", app).innerHTML = A.kartenwahl(); }

  // ---------- Bilder ----------
  // Sie liegen je Objekt in einer eigenen Datei und werden erst beim Öffnen entschlüsselt. Höchstens sechs Objekte bleiben im Speicher.
  function bilder(nr) {
    let b = S.bilder.get(nr); S.bilder.delete(nr); if (!b) b = T.lesen(`bilder-${nr}`).catch(() => null);
    S.bilder.set(nr, b); while (S.bilder.size > 6) S.bilder.delete(S.bilder.keys().next().value); return b;
  }
  async function ladeBilder(o, w) {
    const ziele = $$("img[data-bild]", w); if (!ziele.length) return;
    const l = await bilder(o.nr), art = devicePixelRatio > 1.4 ? "gross" : "klein";
    for (const b of ziele) if (b.isConnected) { const d = l?.[art][b.dataset.bild] || l?.gross[b.dataset.bild]; if (d) { b.src = jpeg(d); b.hidden = false; } else b.closest(".bild").classList.add("bild-fehlt"); }
  }
  function fotoKnoepfe(w) {
    const r = $(".fotos", w), l = $(".fr-links", w), re = $(".fr-rechts", w); if (!r || !l) return;
    const wo = () => { l.hidden = r.scrollLeft < 8; re.hidden = r.scrollLeft + r.clientWidth > r.scrollWidth - 8; };
    r.addEventListener("scroll", wo, { passive: true }); new ResizeObserver(wo).observe(r); wo();
  }
  let schau = null;
  async function oeffneBild(teil, start, ausloeser) {
    const o = aktuell(), liste = A.bilderVon(o)[teil], l = await bilder(o.nr); if (!l || aktuell()?.id !== o.id) return;
    schau = { liste, i: start, ausloeser };
    schauer.innerHTML = `<div class="bt-reihe">${liste.map((b, i) => `<figure data-i="${i}"><img src="${jpeg(l.gross[b.nr])}" alt="${t(A.bildname(b, i))}" data-b="${b.b}" data-h="${b.h}" draggable="false"></figure>`).join("")}</div>
      <div class="bt-oben">${A.rund("bt-lupe", "Vergrößern", "lupe")}${A.rund("bt-zu", "Schließen", "zu")}</div>${liste.length > 1 ? A.rund("bt-links", "Voriges Bild", "links", "bt-links") + A.rund("bt-rechts", "Nächstes Bild", "rechts", "bt-rechts") : ""}<p class="bt-text" aria-live="polite"></p>`;
    schauer.showModal(); groessen(); const reihe = $(".bt-reihe", schauer); reihe.scrollLeft = start * reihe.clientWidth; $('[data-tu="bt-zu"]', schauer).focus();
    reihe.addEventListener("scroll", () => { const i = Math.round(reihe.scrollLeft / reihe.clientWidth); if (schau && i !== schau.i) { schau.i = i; lupeAus(); beschrifte(); } }, { passive: true }); beschrifte();
  }
  function groessen() { // Kleine Bilder höchstens 1,6-fach, sonst werden sie matschig
    const reihe = $(".bt-reihe", schauer); if (!reihe) return;
    $$("img", reihe).forEach(b => { const w = +b.dataset.b, h = +b.dataset.h, k = Math.min((reihe.clientWidth - (BREIT.matches ? 200 : 0)) / w, (reihe.clientHeight - 200) / h, 1.6); b.style.setProperty("--b", w * k + "px"); b.style.setProperty("--gross", Math.max(w * k * 2.4, Math.min(w * 1.6, w * k * 4)) + "px"); });
  }
  function beschrifte() {
    const { liste, i } = schau, l = $(".bt-links", schauer), r = $(".bt-rechts", schauer);
    $(".bt-text", schauer).innerHTML = `<b>${t(A.bildname(liste[i], i))}</b>${liste.length > 1 ? `<span>${i + 1} von ${liste.length}</span>` : ""}`; if (l) { l.disabled = i === 0; r.disabled = i === liste.length - 1; }
  }
  const blaettere = d => { const r = $(".bt-reihe", schauer); lupeAus(); r.scrollTo({ left: (schau.i + d) * r.clientWidth, behavior: sanft() }); };
  const lupenKnopf = (symbol, name) => { const k = $('[data-tu="bt-lupe"]', schauer); if (k) { k.innerHTML = Z(symbol); k.setAttribute("aria-label", name); k.title = name; } };
  function lupeAus() { $$("figure.nah", schauer).forEach(f => f.classList.remove("nah")); lupenKnopf("lupe", "Vergrößern"); }
  function lupe(x = 0.5, y = 0.5) {
    const f = $(`figure[data-i="${schau.i}"]`, schauer), nah = !f.classList.contains("nah"); lupeAus(); if (!nah) return;
    f.classList.add("nah"); f.scrollLeft = (f.scrollWidth - f.clientWidth) * x; f.scrollTop = (f.scrollHeight - f.clientHeight) * y; lupenKnopf("lupeweg", "Verkleinern");
  }
  schauer.addEventListener("click", e => { if (e.target.tagName === "IMG") { const r = e.target.getBoundingClientRect(); lupe((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); } });
  schauer.addEventListener("close", () => { schauer.innerHTML = ""; schau?.ausloeser?.focus({ preventScroll: true }); schau = null; });

  // ---------- Handlungen ----------
  const druecke = (tu, w) => $$(`[data-tu="${tu}"]`, app).forEach(k => k.setAttribute("aria-pressed", k.dataset.wert === w));
  function listeNeu(tu, w) { // Suchprofil oder Sicht gewechselt
    S.gewaehlt = null;
    if (BREIT.matches) { if (!A.reihenfolge().some(o => o.id === S.jetzt.objekt)) S.jetzt.objekt = A.reihenfolge()[0]?.id || S.jetzt.objekt; zeigePC(""); const l = $(".ob-leiste", app), o = aktuell(); if (l && o) l.replaceWith(vonHtml(A.objektLeiste(o))); return zeigStand(); }
    const sicht = $(".segmente", app); if (tu === "profil") sicht?.replaceWith(vonHtml(A.sichtWahl())); else $(".wahl", app)?.replaceWith(vonHtml(A.profilWahl())); druecke(tu, w); wahlZeigen(true);
    if (S.alsKarte) { $(".kv-wahl", app).innerHTML = ""; L.neu(); } else $("#liste", app).innerHTML = A.trefferListe();
  }
  const KURZ = 2200;
  function melde(k, text) { // kurze Antwort direkt am Knopf
    if (k.dataset.meldet) return; k.dataset.meldet = "1"; const alt = k.innerHTML; k.setAttribute("aria-live", "polite"); k.innerHTML = k.matches(".knopf") ? `${Z("erledigt")}${text}` : `<span>${text}</span>${Z("erledigt")}`;
    setTimeout(() => { delete k.dataset.meldet; if (k.isConnected) k.innerHTML = alt; }, KURZ);
  }
  async function inKalender(k) {
    const liste = A.gezeigteFristen(), voll = S.einst.kalender === "adresse", beschreibe = voll ? f => { const o = objekt(f.id); return { titel: `${f.art}, ${o.adresse}, ${o.ort}`, ort: B.adresseVoll(o), text: `${f.text}\nTermin ${f.nr}` }; } : null, text = window.KALENDER.datei(liste, { beschreibe });
    if (P.teilen) { try { await P.teilen("Termine.ics", "text/calendar", text); } catch (f) { if (f.name !== "AbortError") frage({ titel: "Nicht weitergegeben", text: "Das Teilen-Menü ließ sich nicht öffnen. Versuch es noch einmal.", ja: "Verstanden" }); } return; }
    if (!("showSaveFilePicker" in window)) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" })); a.download = "Termine.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
    try { const d = await showSaveFilePicker({ suggestedName: "Termine.ics", types: [{ description: "Kalenderdatei", accept: { "text/calendar": [".ics"] } }] }), w = await d.createWritable(); await w.write(text); await w.close(); melde(k, "Gespeichert"); }
    catch (f) { if (f.name !== "AbortError") frage({ titel: "Nicht gespeichert", text: "Die Kalenderdatei ließ sich dort nicht anlegen. Wähl einen anderen Ordner.", ja: "Verstanden" }); }
  }
  const TU = {
    neuladen: () => location.reload(), zurueck, hoch: () => geh("einstellungen", "zurueck"),
    sperren: async () => { if (offen.size && !T.schreibbar() && T.kann() && (await frage({ titel: "Vorher speichern?", text: "Eine Änderung ist noch nicht gespeichert. Ohne Speichern ist sie weg, sobald du diese Seite schließt.", ja: "Speichern", nein: "Nur sperren" }))) await verbinden(); sperren(); },
    "blatt-ja": () => antwort?.(true), "blatt-nein": () => antwort?.(false),
    zeigen: (w, k) => { const f = $("#passwort"), an = f.type === "password"; f.type = an ? "text" : "password"; k.textContent = an ? "Verbergen" : "Anzeigen"; k.setAttribute("aria-pressed", an); f.focus(); },
    speichern: async () => { if (T.schreibbar() && stand !== "fehler") plane(0); else await verbinden(); },
    profil: w => { S.profil = w || null; if (BREIT.matches && !A.mitTreffern()) return geh("treffer"); listeNeu("profil", w); },
    sicht: w => { S.sicht = w; listeNeu("sicht", w); },
    vorgemerkt: w => { S.nurVorgemerkt = !!w; neuzeichnen(); },
    ansicht: () => { if (!S.alsKarte) merke(); S.alsKarte = !S.alsKarte; S.gewaehlt = null; zeige("zurueck"); $('[data-tu="ansicht"]', app).focus({ preventScroll: true }); },
    alles: w => { S.offen.add(w); neuzeichnen(); },
    karte: w => L.tu(w),
    status: w => {
      const id = S.jetzt.objekt, neu = aktuell().status === w ? null : w; aendern("notizen", n => { const o = (n.objekte[id] ||= {}); if (neu) o.status = neu; else delete o.status; });
      if (!objekt(id)) return neuzeichnen(); // nur wegen des Status in der Liste gewesen
      druecke("status", neu); $$(`[data-status-von="${id}"]`, app).forEach(m => { m.outerHTML = B.statusMarke(objekt(id)); }); $$(`.frist[data-obj="${id}"]`, app).forEach(f => f.classList.toggle("blass", neu === "verworfen"));
      if (S.jetzt.basis === "fristen" && BREIT.matches) neuzeichnen();
    },
    schritt: w => {
      const id = S.jetzt.objekt, an = !aktuell().ablauf.find(a => a.id === w).erledigt; aendern("notizen", n => { ((n.objekte[id] ||= {}).schritte ||= {})[w] = an; });
      const fokus = fokusMerken(); $(`[data-schritte="${id}"]`, app).innerHTML = A.schritte(aktuell()); fokus();
    },
    bild: (w, k) => { const [teil, i] = w.split("|"); oeffneBild(teil, Number(i), k); },
    fotos: w => { const r = $(".fotos", app); r.scrollBy({ left: w * r.clientWidth * 0.8, behavior: sanft() }); },
    modus: w => { aendern("einstellungen", e => { e.aussehen = w; }); setzeModus(); druecke("modus", w); },
    kopieren: async (w, k) => {
      const o = aktuell(), text = w === "frage" ? A.frage(o) : A.koordinaten(o);
      try { await navigator.clipboard.writeText(text); melde(k, "Kopiert"); } catch { frage({ titel: "Kopieren nicht erlaubt", text: `Der Browser lässt es hier nicht zu. Markiere den Text und kopiere ihn selbst:<br><br><span class="bl-text">${t(text)}</span>`, ja: "Schließen" }); }
    },
    kalender: (w, k) => inKalender(k),
    blaettern: w => blaettern(Number(w)),
    "bt-zu": () => schauer.close(), "bt-links": () => blaettere(-1), "bt-rechts": () => blaettere(1), "bt-lupe": () => lupe(),
    ...P.TU, ...E.TU,
  };
  function blaettern(d) {
    const r = A.reihenfolge(), i = r.findIndex(o => o.id === S.jetzt.objekt), n = r[Math.max(0, Math.min(r.length - 1, i + d))]; if (!n || n.id === S.jetzt.objekt) return;
    const inListe = document.activeElement?.matches(".treffer, .vg-zeile"); oeffneObjekt(n.id);
    if (inListe) $(`.treffer[data-obj="${n.id}"], .vg-zeile[data-obj="${n.id}"]`, app)?.focus({ preventScroll: true });
  }

  // ---------- Aussehen ----------
  const DUNKEL = matchMedia("(prefers-color-scheme: dark)");
  function setzeModus() { const m = S.einst?.aussehen || "auto"; wurzel.dataset.modus = m === "auto" ? (DUNKEL.matches ? "dunkel" : "hell") : m; themenfarbe(); }
  const themenfarbe = () => { $('meta[name="theme-color"]').content = getComputedStyle(app).getPropertyValue("--grund").trim(); };
  DUNKEL.addEventListener("change", setzeModus);
  // Am iPhone gilt die Textgröße aus den Systemeinstellungen. Die Leisten bleiben gleich groß, wie dort üblich.
  function textgroesse() {
    if (!CSS.supports("-webkit-touch-callout", "none") || !CSS.supports("font", "-apple-system-body")) return;
    const p = document.createElement("p"); p.style.font = "-apple-system-body"; document.body.append(p); wurzel.style.fontSize = Math.min(2, Math.max(0.9, parseFloat(getComputedStyle(p).fontSize) / 17)) * 100 + "%"; p.remove();
  }

  // ---------- Ereignisse ----------
  document.addEventListener("click", e => {
    if (e.defaultPrevented) return; const k = e.target.closest("[data-tu], [data-geh], [data-obj]"); if (!k) return;
    if (k.tagName === "A") { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); }
    const { tu, geh: ziel, obj, wert } = k.dataset;
    if (tu) return void TU[tu]?.(wert, k); if (ziel) return geh(ziel); if (k.matches(".nadel") && !BREIT.matches) return waehleNadel(obj); oeffneObjekt(obj);
  });
  document.addEventListener("submit", e => { e.preventDefault(); const f = e.target.dataset.form; if (f === "oeffnen") oeffnen(e.target); else if (f) E.FORM[f](e.target); });
  // Ertragswert am Objekt: rechnet beim Tippen mit. Ungültiges wird erst beim Verlassen des Feldes erklärt und nie übernommen.
  function ertragFeld(f, fertig) {
    const o = aktuell(), k = f.dataset.ertrag, [von, bis] = window.ERTRAGSWERT.GRENZEN[k] || []; if (!o?.ertrag) return;
    let w = k === "bis" ? f.value || null : H.zahlAus(f.value), fehler = ""; const prozent = k === "zins";
    if (k === "bis") { if (f.validity.badInput || (w && (w < "2000" || w > "2100"))) fehler = "Dieses Datum passt nicht."; else if (w === o.ertrag.bisVorgabe) w = null; }
    else if (Number.isNaN(w)) fehler = "Das ist keine Zahl. Beispiel: 14,50"; else if (w != null && (w < von || w > bis)) fehler = `Erlaubt sind ${H.knapp(von, 1)} bis ${H.zahl(bis)}.`;
    const satzfeld = document.getElementById(`${f.id}f`); if (fertig || !fehler) { satzfeld.innerHTML = fehler ? `${Z("ungeklaert")}<span>${fehler}</span>` : ""; satzfeld.hidden = !fehler; if (fehler) f.setAttribute("aria-invalid", "true"); else f.removeAttribute("aria-invalid"); }
    if (fehler) return; const roh = w; if (prozent && w != null) w = Math.round(w * 1e4) / 1e6; if (fertig) f.value = k === "bis" ? w || o.ertrag.bisVorgabe || "" : roh == null ? "" : H.knapp(roh, 2);
    if ((o.ertrag.eigen[k] ?? null) === w) return;
    aendern("notizen", n => { const x = (n.objekte[o.id] ||= {}), e = { ...x.ertrag }; if (w == null) delete e[k]; else e[k] = w; if (Object.keys(e).length) x.ertrag = e; else delete x.ertrag; }, true);
    o.ertrag = REGELN.ertragVon(o, S.notizen.objekte[o.id].ertrag, S.einst); const form = f.closest("form"), jetzt = $("#ew-jetzt", form); $("[data-ertragswert]", form).innerHTML = A.ertragWert(o); $("[data-ertragsatz]", app).innerHTML = A.ertragSatz(o); if (jetzt) jetzt.closest("li").hidden = !o.ertrag.fragJetzt;
  }
  document.addEventListener("change", e => { if (e.target.dataset?.ertrag) ertragFeld(e.target, true); else if (e.target.dataset?.miete) window.MIETEN.uebernimm(e.target); else if (e.target.dataset?.feld) E.uebernimm(e.target); else if (e.target.dataset?.datei) E.dateiLesen(e.target); });
  document.addEventListener("input", e => {
    const d = e.target.dataset || {}; if (d.suche) return E.sucheZeigen(e.target); if (d.ertrag) return ertragFeld(e.target); if (!d.notiz) return;
    const o = objekt(d.notiz), w = e.target.value; if (!o) return; o.notiz = w; aendern("notizen", n => { const x = (n.objekte[d.notiz] ||= {}); if (w) x.notiz = w; else delete x.notiz; }, true);
  });
  document.addEventListener("toggle", e => { // lange Listen erst beim Aufklappen bauen
    const id = e.target.dataset?.klappe; if (!id) return; const f = $(".klappe", e.target);
    if (!e.target.open) S.offen.delete(id); else { S.offen.add(id); if (!f.firstElementChild) f.innerHTML = A.KLAPPE[id](); }
    const l = $(".ob-leiste", app), o = aktuell(); if (id === "weit" && l && o) l.replaceWith(vonHtml(A.objektLeiste(o)));
  }, true);
  // Liste, Karte und Fristen zeigen beim Überfahren dasselbe Objekt
  const zeigHeiss = e => { if (!BREIT.matches) return; const z = e.target.closest?.("[data-obj]")?.dataset.obj || ""; if (z !== heiss) { heiss = z; marken().forEach(x => x.classList.toggle("heiss", !!z && trifft(x, z))); } };
  document.addEventListener("pointerover", e => { if (e.pointerType === "mouse") zeigHeiss(e); }); document.addEventListener("focusin", zeigHeiss);
  document.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !S.D || blatt.open) return;
    if (schauer.open) { if (e.key === "ArrowLeft" && schau.i > 0) blaettere(-1); if (e.key === "ArrowRight" && schau.i < schau.liste.length - 1) blaettere(1); return; }
    if (!BREIT.matches || !A.mitTreffern() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.closest?.(".ob-roll")) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); blaettern(e.key === "ArrowDown" ? 1 : -1); }
  });
  addEventListener("scroll", kopfStand, { passive: true });
  addEventListener("resize", () => { groessen(); kopfStand(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { textgroesse(); pruefeZeit(); } else if (offen.size && T.schreibbar()) speichere(); }); // am iPhone kann danach Schluss sein
  BREIT.addEventListener("change", () => { if (!S.D) return; gebaut = ""; if (!BREIT.matches && A.mitTreffern()) S.jetzt = { ...S.jetzt, objekt: null, seite: null }; zeige("zurueck"); });

  // Am iPhone: neues Paket im laufenden Betrieb. Vorher muss alles gespeichert sein, danach beginnt die App mit den neuen Daten.
  async function wechsle(f) { await speichere(); if (offen.size) throw new Error("ungespeichert"); await f(); S.bilder = new Map(); L.vergiss(); gebaut = ""; await lade(); }
  window.APP = { aendern, neuzeichnen, geh, frage, verbinden, wechsle, zeigeSperre, zeigeOhneDaten };
  history.scrollRestoration = "manual"; setzeModus(); textgroesse();
  T.vorhanden().then(k => (k ? zeigeSperre() : zeigeOhneDaten(P.leer())));
})();
