// Am iPhone: bewahrt das verschlüsselte Paket im Speicher dieser App auf und öffnet es. Gegenstück zu tresor.js und platz.js am PC.
// Gespeichert wird nur Verschlüsseltes, unter Nummern statt Namen. Schlüssel und Klartext leben nur im Arbeitsspeicher.
(function () {
  "use strict";
  const C = window.SCHLOSS, PAKET = window.PAKET, H = window.HILFE, Z = window.ZEICHEN;
  const { FalschePassphrase, Beschaedigt, Fehlt, alsText, ausText, zu, auf } = C, NAME = "Radar";
  class AndereDaten extends Error {}
  const EIGEN = ["notizen", "einstellungen"], UEBERGABE = "eigen2"; // was hier geändert wurde, liegt neben dem Paket und geht ihm vor

  // ---------- Speicher des Geräts ----------
  let verbindung = null;
  const speicher = () => (verbindung ||= new Promise((ja, nein) => { const r = indexedDB.open("app", 1); r.onupgradeneeded = () => r.result.createObjectStore("teile"); r.onsuccess = () => ja(r.result); r.onerror = () => { verbindung = null; nein(r.error); }; }));
  async function tu(art, f) {
    const d = await speicher();
    return new Promise((ja, nein) => { const v = d.transaction("teile", art, art === "readwrite" ? { durability: "strict" } : undefined), e = f(v.objectStore("teile")); v.oncomplete = () => ja(e?.result); v.onerror = v.onabort = () => nein(v.error || new Error("abgebrochen")); });
  }
  const hol = k => tu("readonly", l => l.get(k)), leg = (k, w) => tu("readwrite", l => { l.put(w, k); });
  const reihe = gen => IDBKeyRange.bound([gen], [gen + 1], false, true); // alle Teile einer Ladung

  // ---------- Öffnen und lesen ----------
  let schluessel = null, stand = null, teile = new Map(), wartend = null; // wartend: ausgewählt, aber noch nicht geöffnet
  const ladeStand = async () => (stand ||= (await hol("stand")) || null);
  const ordne = liste => new Map(liste.map((x, nr) => [x.name, { nr, iv: x.iv }]));
  async function ausPaket(name, gen = stand.gen, map = teile, mit = schluessel) {
    const x = map.get(name); if (!x) return null; const b = await hol([gen, x.nr]); if (!b) throw new Beschaedigt(name);
    try { return JSON.parse(new TextDecoder().decode(await C.auspacken(await C.entschluesselnRoh(mit, name, C.bytes(x.iv), b)))); } catch { throw new Beschaedigt(name); }
  }
  const eigeneWahl = w => ({ aussehen: w.aussehen, kalender: w.kalender }); // von den Einstellungen gehört nur das zum Gerät, der Rest kommt immer aus dem Paket
  const eigenes = async (nr, name, mit = schluessel) => { const k = await hol("eigen" + nr); return k ? auf(mit, name, k) : null; };

  // Übernimmt das ausgewählte Paket. Das alte bleibt gültig, bis das neue vollständig und geprüft am Gerät liegt.
  async function uebernimm(mit, melde, frage) {
    const { datei, kopf } = wartend, liste = await PAKET.verzeichnis(kopf, mit), alt = await ladeStand(), gen = (alt?.gen || 0) + 1, neu = ordne(liste);
    let alteTeile = null; if (alt) try { alteTeile = ordne(await PAKET.verzeichnis(alt.kopf, mit)); } catch { /* gehört zu anderen Daten */ }
    if (alt && !alteTeile) {
      if (!frage) throw new AndereDaten(); // im laufenden Betrieb nie
      if (!(await frage({ titel: "Das ist ein anderer Bestand", text: "Dieses Paket stammt nicht aus denselben Daten wie das bisherige. Was du hier am iPhone notiert hast, geht beim Wechsel verloren.", ja: "Trotzdem wechseln", nein: "Abbrechen", rot: true }))) throw new AndereDaten();
    }
    await tu("readwrite", l => { l.delete(reihe(gen)); }); // Reste eines abgebrochenen Versuchs
    for (const [nr, x] of liste.entries()) {
      const b = await PAKET.roh(datei, x); try { await C.entschluesselnRoh(mit, x.name, C.bytes(x.iv), b); } catch { throw new Beschaedigt("paket"); }
      await leg([gen, nr], b); melde?.(nr + 1, liste.length);
    }
    // Eigene Änderungen mitnehmen. Hat der PC sie schon übernommen, gilt als gemeinsamer Stand, was damals übergeben wurde.
    const mein = alteTeile ? await eigenes(0, "notizen", mit).catch(() => null) : null; let notizen = null;
    if (mein) {
      const dort = await ausPaket("notizen", gen, neu, mit), damals = await eigenes(2, "uebergabe", mit).catch(() => null);
      const basis = damals && dort.geraet?.am === damals.am ? { ...mein, objekte: damals.objekte, ...(damals.mieten ? { mieten: damals.mieten } : {}) } : await ausPaket("notizen", alt.gen, alteTeile, mit).catch(() => ({}));
      notizen = await zu(mit, "notizen", PAKET.mischeNotizen(basis, mein, dort));
    }
    const jetzt = { gen, kopf };
    await tu("readwrite", l => { l.put(jetzt, "stand"); if (notizen) l.put(notizen, "eigen0"); else l.delete("eigen0"); if (!alteTeile) l.delete("eigen1"); l.delete(UEBERGABE); if (alt) l.delete(reihe(alt.gen)); });
    stand = jetzt; teile = neu; schluessel = mit; wartend = null; navigator.storage?.persist?.().catch(() => {});
    return { neuePassphrase: !!alt && alt.kopf.salz !== kopf.salz };
  }

  const T = {
    FalschePassphrase, Beschaedigt, Fehlt, AndereDaten, ausSicherung: [], ausText,
    offen: () => !!schluessel, schreibbar: () => !!schluessel, kann: () => true, wartet: () => !!wartend,
    vorhanden: async () => { try { return wartend || (await ladeStand()); } catch { return null; } },
    // Merkt sich eine ausgewählte Datei. Gelesen wird sie erst mit der Passphrase.
    async waehle(datei) { const kopf = await PAKET.lies(datei); if (!kopf.runden) throw new Beschaedigt("paket"); wartend = { datei, kopf }; },
    verwirf() { wartend = null; },
    async oeffnen(passphrase, sag, frage) {
      const kopf = wartend ? wartend.kopf : (await ladeStand()).kopf, mit = await PAKET.schluesselVon(kopf, passphrase);
      if (wartend) return uebernimm(mit, (i, n) => sag?.(`Wird geprüft, ${i} von ${n}`), frage || (async () => true));
      teile = ordne(await PAKET.verzeichnis(kopf, mit)); schluessel = mit;
    },
    // Neues Paket im laufenden Betrieb. Dieselben Daten haben denselben Datenschlüssel, auch nach einer neuen Passphrase.
    async nachladen(datei, melde) {
      await T.waehle(datei);
      try { try { await PAKET.verzeichnis(wartend.kopf, schluessel); } catch { throw new AndereDaten(); } return await uebernimm(schluessel, melde, null); } finally { wartend = null; }
    },
    async lesen(name) {
      const nr = EIGEN.indexOf(name); let e = null; if (nr >= 0) try { e = await eigenes(nr, name); } catch { T.ausSicherung.push(name); }
      return nr === 1 ? { ...(await ausPaket(name)), ...e } : e || ausPaket(name);
    },
    frisch: name => T.lesen(name),
    auspacken: (name, k) => auf(schluessel, name, k), einpacken: async (name, inhalt) => alsText(name, await zu(schluessel, name, inhalt)),
    async schreiben(name, inhalt) {
      const nr = EIGEN.indexOf(name); if (nr < 0) throw new Error("Ungültiger Name");
      const w = nr === 1 ? eigeneWahl(inhalt) : inhalt; await leg("eigen" + nr, await zu(schluessel, name, w));
      if (JSON.stringify(await eigenes(nr, name)) !== JSON.stringify(w)) throw new Beschaedigt(name);
    },
    schliessen() { schluessel = null; teile = new Map(); },
    groesse: () => stand?.kopf.groesse || 0,

    // Was hier seit dem Paket geändert wurde, als verschlüsselte Datei für den PC. vorher: was zuletzt übergeben wurde.
    async aenderungen() {
      const nur = n => ({ objekte: n?.objekte || {}, mieten: n?.mieten || {} }), mein = nur(await T.lesen("notizen")), am = new Date().toISOString(), vorher = await eigenes(2, "uebergabe").catch(() => null);
      const k = await zu(schluessel, "aenderungen", { am, basis: nur(await ausPaket("notizen")), vorher, mein });
      return { datei: await PAKET.baue(schluessel, null, [{ name: "aenderungen", ...k }]), merken: async () => leg(UEBERGABE, await zu(schluessel, "uebergabe", { am, ...mein })) };
    },
    async geaendert() {
      const a = await ausPaket("notizen"), b = await T.lesen("notizen"), zahl = k => { const x = a?.[k] || {}, y = b?.[k] || {}; return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(i => JSON.stringify(x[i] || {}) !== JSON.stringify(y[i] || {})).length; };
      return { objekte: zahl("objekte"), mieten: zahl("mieten") };
    },
    async leeren() { T.schliessen(); stand = null; wartend = null; await tu("readwrite", l => { l.clear(); }); },
  };

  // ---------- Programm am Gerät ----------
  // sw.js legt das Programm am Gerät ab, danach läuft alles ohne Internet. Ändert sich das Programm im Netz, sagt es die App vor dem Öffnen.
  const P = {
    name: NAME, passfeld: "current-password", fassung: document.querySelector('meta[name="fassung"]')?.content || "", neu: "", bereit: false,
    STAND: { fehler: ["Speichern hat nicht geklappt. Ist noch Platz am Gerät?", "Noch einmal"], gehtnicht: ["Nicht gespeichert."] },
    verbinden: async () => true, ohneEdikte: { titel: "Das Paket ist leer", text: "Doppelklick am PC auf „Aktualisieren“ und wähl das neue hier aus." },
    schluesselFehler: x => (x instanceof AndereDaten ? "Nichts geändert. Es gilt weiter das bisherige Paket." : x?.name === "QuotaExceededError" ? "Am Gerät ist zu wenig Platz für dieses Paket." : "Das Paket ist beschädigt oder unvollständig kopiert. Wähl es noch einmal aus."),
    dateiFehler: () => "Ein Teil des Pakets ist beschädigt. Wähl es noch einmal aus.",
    zuAlt: "Am PC „Aktualisieren“ doppelklicken und das neue Paket hier laden.", beschaedigt: "Das Paket noch einmal laden.",
    vorher: async () => { const l = await T.lesen("orte"); if (l) window.REGELN.setzeOrte(l); },
    // Teilen-Menü des Geräts. Wo es fehlt, etwa in einem Browser am PC, wird die Datei heruntergeladen.
    async teilen(name, typ, inhalt) {
      const d = new File([inhalt], name, { type: typ }); if (navigator.canShare?.({ files: [d] })) return navigator.share({ files: [d] });
      const a = document.createElement("a"); a.href = URL.createObjectURL(d); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    TU: { uebernehmen: () => { gewollt = true; const w = P.anmeldung?.waiting; if (w) w.postMessage("uebernehmen"); else location.reload(); }, verwerfen: () => { T.verwirf(); T.vorhanden().then(k => (k ? window.APP.zeigeSperre() : window.APP.zeigeOhneDaten(P.leer()))); } },
  };
  const waehler = (text, klasse) => `<label class="${klasse} datei"><span>${text}</span><input type="file" class="nur-vorlesen" data-datei="paket"></label>`;
  let gewollt = false, gesagt = false; const neuSatz = () => (P.neu === "unbekannt" ? "Sie nennt keine Fassung." : `Neu ist Fassung ${P.neu}.`);
  const netzHinweis = () => (P.neu ? `<div class="sp-warnung">${Z("achtung")}<div><strong>Das Pro&shy;gramm im Netz hat sich geändert</strong><p>Hast du gerade selbst eine neue Fassung veröffentlicht? Dann übernimm sie. Wenn nicht, gib die Passphrase nicht ein, auch nicht beim nächsten Start, und sieh am PC in deinem GitHub-Konto nach.</p><p data-fassung>${neuSatz()}</p><button type="button" class="knopf" data-tu="uebernehmen">Neue Fassung übernehmen</button></div></div>` : "");
  P.sperreOben = () => netzHinweis() + (wartend ? '<p class="sp-hinweis">Paket ausgewählt. Öffne es mit der Passphrase vom PC.</p>' : "");
  P.sperreUnten = () => (wartend ? '<button type="button" class="sp-neben" data-tu="verwerfen">Abbrechen</button>' : waehler("Anderes Paket auswählen", "sp-neben"));

  // Am iPhone hält Safari den Speicher einer Webseite nur einige Tage. Am Home-Bildschirm bleibt er, deshalb geht es dort weiter.
  const alsApp = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches, inSafari = CSS.supports("-webkit-touch-callout", "none") && !alsApp;
  P.leer = () => (inSafari
    ? { titel: "Zum Home-Bildschirm", text: "Dort läuft die App ohne Internet, und dein Paket bleibt am Gerät.", mehr: `<ol class="sp-schritte zellen"><li>In Safari auf „Teilen“ tippen. Fehlt das Zeichen, zuerst auf die drei Punkte.</li><li>„Zum Home-Bildschirm“ wählen. Steht dort „Als Web-App öffnen“, bleibt es eingeschaltet.</li><li>${NAME} vom Home-Bildschirm öffnen.</li></ol>` }
    : { titel: "Noch kein Paket", text: "Doppelklick am PC auf „Aktualisieren“ und richte die Kamera auf das Bild, das dort erscheint. Danach wählst du hier die Datei „Paket“ aus, meist unter „Downloads“.", mehr: `${netzHinweis()}${waehler("Paket auswählen", "haupt")}<p class="fehlersatz" role="alert" hidden></p><p class="sp-bereit" role="status">${bereitText()}</p>` });
  const bereitText = () => (P.bereit ? `${Z("erledigt")}<span>Das Programm liegt am Gerät und braucht kein Internet mehr.</span>` : "");

  const frisch = () => { T.vorhanden().then(k => (k ? window.APP.zeigeSperre() : window.APP.zeigeOhneDaten(P.leer()))); };
  // Die Warnung kommt immer: am Sperrbildschirm über dem Feld, auch wenn dort schon etwas steht, in der offenen App als Rückfrage.
  function warne() {
    if (T.offen()) {
      if (gesagt) return; gesagt = true;
      return window.APP.frage({ titel: "Das Programm im Netz hat sich geändert", text: "Hast du gerade selbst eine neue Fassung veröffentlicht? Dann passt alles. Wenn nicht, gib die Passphrase beim nächsten Start nicht ein und sieh am PC in deinem GitHub-Konto nach.", ja: "Verstanden" });
    }
    const da = document.querySelector("[data-fassung]"), form = document.querySelector('[data-form="oeffnen"]'); if (da) da.textContent = neuSatz(); else if (form && form.querySelector("#passwort").value) form.querySelector("h1").insertAdjacentHTML("afterend", netzHinweis()); else frisch();
  }
  async function programm() {
    if (!("serviceWorker" in navigator) || !isSecureContext) return;
    // Ein fremdes Programm würde sich sofort selbst einsetzen und auf die Frage nach der Fassung schweigen. Gewarnt wird deshalb, sobald es am Gerät ist.
    const neuGefunden = w => {
      const sieh = () => {
        if (P.neu || !["installed", "activating", "activated"].includes(w.state)) return; P.neu = "unbekannt"; warne();
        const k = new MessageChannel(); k.port1.onmessage = e => { P.neu = H.text(String(e.data).slice(0, 20)) || "unbekannt"; warne(); }; w.postMessage("fassung", [k.port2]);
      };
      sieh(); w.addEventListener("statechange", sieh);
    };
    try {
      const vorher = !!navigator.serviceWorker.controller, r = P.anmeldung = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
      if (r.waiting) neuGefunden(r.waiting); if (r.installing && vorher) neuGefunden(r.installing); r.addEventListener("updatefound", () => { if (vorher || P.bereit) neuGefunden(r.installing); });
      navigator.serviceWorker.addEventListener("controllerchange", () => { if (gewollt) location.reload(); }); // nur auf deinen Wunsch, sonst läuft hier das alte Programm weiter
      await navigator.serviceWorker.ready; P.bereit = true; const e = document.querySelector(".sp-bereit"); if (e) e.innerHTML = bereitText();
    } catch { /* ohne Internet beim ersten Mal, der nächste Start versucht es wieder */ }
  }
  addEventListener("load", programm);
  // Beim Start sieht der Browser selbst nach. Liegt die App gesperrt im Hintergrund, startet sie beim Zurückholen nicht neu, deshalb hier.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !T.offen()) P.anmeldung?.update().catch(() => {}); });

  window.TRESOR = T; window.PLATZ = P;
})();
