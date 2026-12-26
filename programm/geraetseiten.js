// Einstellungen am iPhone. Marktmieten lassen sich hier ändern (mieten.js). Suchprofile und Finanzwerte gibt es hier nicht, die bleiben am PC (eingaben.js).
(function () {
  "use strict";
  const B = window.BAU, H = window.HILFE, Z = window.ZEICHEN, M = window.MIETEN, A = window.ANSICHTEN, T = window.TRESOR, P = window.PLATZ;
  const { S, NB, t, $, BREIT, mehrzahl, paar, gruppe, weiter, handlung, segmente } = B;
  const fuss = s => `<p class="beispiel">${s}</p>`, tagUhr = s => { const d = new Date(s), z = n => String(n).padStart(2, "0"); return `${H.datumJahr(H.iso(d))}, ${H.zeit(`${H.iso(d)}T${z(d.getHours())}:${z(d.getMinutes())}`)}`; };
  let ladeStand = "", gibStand = "", laeuft = false;
  const zeigeIn = (wahl, html) => { const p = $(wahl); if (p) p.innerHTML = html; }, ladeZeige = html => { ladeStand = html; zeigeIn("[data-lade]", html); }, gibZeige = html => { gibStand = html; zeigeIn("[data-gib]", html); };

  function uebersicht() {
    const e = S.einst;
    return `<header class="gross-titel"><h1>Einstellungen</h1></header>${BREIT.matches ? "" : `<ul class="zellen">${handlung("sperren", "Sperren", "schloss")}</ul>`}
      ${gruppe("Paket vom PC", `<ul class="zellen">${weiter("einstellungen/paket", "Paket", e.paket?.am ? H.datum(H.iso(new Date(e.paket.am))) : "", "Neues laden, Änderungen an den PC geben")}</ul>${fuss("Suchprofile und Finanzwerte änderst du am PC. Mit dem nächsten Paket gelten sie auch hier.")}`)}
      ${gruppe("Ertragswert", `<ul class="zellen">${weiter("einstellungen/mieten", "Marktmieten", mehrzahl(Object.keys(M.werte()).length, "Ort", "Orte"), "Je Bezirk, hier änderbar")}</ul>`)}
      ${gruppe("Aussehen", segmente("Aussehen", "modus", [["auto", "Automatisch"], ["hell", "Hell"], ["dunkel", "Dunkel"]], e.aussehen))}
      ${gruppe("Kalender", segmente("Namen im Kalender", "kalendername", [["neutral", "Neutral"], ["adresse", "Mit Adresse"]], e.kalender) + fuss(e.kalender === "adresse" ? "Adresse und Art stehen in der Kalenderdatei. Wer deinen Kalender sieht, sieht auch sie." : "Einträge heißen „Termin“ mit Nummer. Die Nummer findest du hier unter „Fristen“."))}
      ${A.daten()}
      ${gruppe("Sicherheit", `<ul class="zellen">${weiter("einstellungen/wo", "Was liegt wo?")}${weiter("einstellungen/programm", "Programm", P.fassung ? `Fassung ${P.fassung}` : "")}${weiter("einstellungen/quellen", "Quellen")}</ul>`)}`;
  }
  function mieten() {
    const da = M.andere();
    return `<form class="bogen" autocomplete="off" novalidate><p class="einleitung">Der Hauptmietzins netto je m² und Monat. Beim Objekt ist er der Vorschlag für den Ertragswert, der sofort damit rechnet.</p>
      ${M.wien(undefined, fuss("Leerst du ein Feld, gilt wieder der hinterlegte Wert."))}${da.length ? gruppe("Andere Orte", `<ul class="zellen">${da.map(k => M.zeile(k)).join("")}</ul>`) : ""}
      ${gruppe("Am PC", fuss("Das Höchstgebot rechnet der PC. Gib ihm deine Änderungen unter „Paket“ weiter, dann kommt es mit dem nächsten Paket. Weitere Orte und den Zinssatz je Lage trägst du dort ein."))}</form>`;
  }
  const waehler = (text, zusatz) => `<li><label class="hinaus datei"><span>${text}<small>${zusatz}</small></span>${Z("sichern")}<input type="file" class="nur-vorlesen" data-datei="paket"${laeuft ? " disabled" : ""}></label></li>`;
  function paket() {
    T.geaendert().then(n => zeigeIn("[data-geaendert]", [n.objekte && mehrzahl(n.objekte, "Objekt", "Objekte"), n.mieten && mehrzahl(n.mieten, "Marktmiete", "Marktmieten")].filter(Boolean).join(", ") || "nichts"), () => {});
    return `${gruppe("Am Gerät", `<dl class="zellen">${S.einst.paket?.am ? paar("Erstellt", tagUhr(S.einst.paket.am)) : ""}${paar("Größe", `${H.zahl(Math.ceil(T.groesse() / 1e6))}${NB}MB`)}</dl><ul class="zellen wege">${waehler("Neues Paket laden", "aus „Dateien“, meist unter „Downloads“")}</ul><p class="fortschritt leise" role="status" data-lade>${ladeStand}</p>${fuss("Was du hier notiert hast, bleibt dabei erhalten.")}`)}
      ${gruppe("Änderungen an den PC", `<dl class="zellen"><div class="paar"><dt>Seit dem Paket geändert<small>Status, Notizen, Checkliste, Marktmieten</small></dt><dd data-geaendert>…</dd></div></dl><ul class="zellen wege">${handlung("weitergeben", "Änderungen weitergeben", "teilen")}</ul><p class="fortschritt leise" role="status" data-gib>${gibStand}</p>${fuss("Es entsteht die verschlüsselte Datei „Aenderungen“. Wähl „In Dateien sichern“. Dann am PC „Aktualisieren“ doppelklicken, die Kamera auf das Bild richten und die Datei auf der Seite auswählen, die sich öffnet.")}`)}
      ${gruppe("Entfernen", `<ul class="zellen">${handlung("entfernen", "Alles von diesem Gerät entfernen", "", "", "rot")}</ul>`)}`;
  }
  const wo = () => `${gruppe("Auf diesem Gerät", `<dl class="zellen">${paar("Programm", "offen lesbar", "Nichts über dich.")}${paar("Paket", "verschlüsselt", "Edikte, Gutachten, Bilder, Suchprofile, Höchstgebote")}${paar("Notizen und Status", "verschlüsselt", "")}${paar("Finanzwerte", "nicht hier", "Sie bleiben am PC, ebenso die Rechnung. Mit dabei sind die Marktmieten und die Annahmen für den Ertragswert.")}${paar("Passphrase", "nicht in der App", "Du kannst sie in der App „Passwörter“ ablegen.")}</dl>`)}
      ${gruppe("Im Netz", `<dl class="zellen">${paar("GitHub", "nur das leere Programm", "ohne Edikte, Treffer und Suchprofile")}${paar("Diese App", "eine Verbindung", "Beim Start fragt das Gerät dort nach einer neuen Fassung des Programms. Sonst geht nichts hinaus, Links öffnen nur auf deinen Tipp.")}</dl>`)}
      ${gruppe("Was du weitergibst", `<dl class="zellen">${paar("Kalenderdatei", "offen lesbar", "Danach gelten die Regeln deines Kalenders. Deshalb die neutralen Namen.")}${paar("„Aenderungen“", "verschlüsselt", "nur für deinen PC lesbar")}</dl>`)}`;
  const programm = () => `<dl class="zellen">${paar("Fassung", P.fassung || "unbekannt", "eine Prüfzahl über alle Programmdateien")}${paar("Ohne Internet", P.bereit ? "bereit" : "noch nicht", P.bereit ? "Das Programm liegt am Gerät." : "Öffne die App einmal mit Internet.")}</dl>
      ${P.neu ? `<div class="haupt-platz"><button type="button" class="haupt" data-tu="fassung">Neue Fassung übernehmen</button></div>${P.neu === "unbekannt" ? "" : fuss(`Neu ist Fassung ${P.neu}.`)}` : ""}${fuss("Ändert sich das Programm im Netz, sagt es die App vor dem Öffnen. Hast du selbst nichts veröffentlicht, gib die Passphrase nicht mehr ein, auch nicht beim nächsten Start, und sieh in deinem GitHub-Konto nach.")}`;
  const SEITEN = { paket: ["Paket", paket], mieten: ["Marktmieten", mieten], meldungen: ["Meldungen", A.meldungen], wo: ["Was liegt wo?", wo], programm: ["Programm", programm], quellen: ["Quellen", A.quellen] };
  const einstellungen = seite => (SEITEN[seite] ? A.unterseite(SEITEN[seite][0], SEITEN[seite][1]()) : uebersicht()), titel = seite => SEITEN[seite]?.[0] || "Einstellungen";

  // ---------- Paket laden ----------
  const fehler = s => `${Z("ungeklaert")}<span>${s}</span>`;
  async function dateiLesen(f) {
    const d = f.files[0]; f.value = ""; if (!d || laeuft) return;
    if (!T.offen()) { // noch gesperrt oder zum ersten Mal: Als Nächstes kommt die Passphrase
      try { await T.waehle(d); return window.APP.zeigeSperre(); } catch { const p = $(".fehlersatz"); p.innerHTML = fehler("Das ist kein Paket. Wähl die Datei „Paket“, die du am PC erstellt hast."); p.hidden = false; return; }
    }
    laeuft = true; ladeZeige("Wird geprüft …"); let r = null;
    try { await window.APP.wechsle(async () => { r = await T.nachladen(d, (i, n) => ladeZeige(`${i} von ${n} Teilen geprüft`)); }); }
    catch (x) { ladeZeige(fehler(x.message === "ungespeichert" ? "Eine Änderung ließ sich vorher nicht speichern. Versuch es noch einmal." : x instanceof T.AndereDaten ? "Dieses Paket stammt aus anderen Daten. Sperr die App und wähl es am Sperrbildschirm aus." : P.schluesselFehler(x))); }
    laeuft = false; if (!r) return; ladeStand = ""; gibStand = "";
    if (r.neuePassphrase) window.APP.frage({ titel: "Neue Passphrase", text: "Das neue Paket öffnest du ab jetzt mit der neuen Passphrase vom PC.", ja: "Verstanden" });
  }

  const TU = {
    kalendername: w => { window.APP.aendern("einstellungen", e => { e.kalender = w; }); window.APP.neuzeichnen(); },
    fassung: async () => { if (await window.APP.frage({ titel: "Neue Fassung übernehmen?", text: "Nur, wenn du sie gerade selbst veröffentlicht hast. Die App sperrt sich und beginnt neu.", ja: "Übernehmen", nein: "Abbrechen" })) { P.TU.uebernehmen(); window.TRESOR.schliessen(); } },
    weitergeben: async () => {
      try { const a = await T.aenderungen(); await P.teilen("Aenderungen.radar", "application/octet-stream", a.datei); await a.merken(); gibZeige(`${Z("erledigt")}<span>Weitergegeben.</span>`); }
      catch (f) { if (f.name !== "AbortError") gibZeige(fehler("Das hat nicht geklappt. Versuch es noch einmal.")); }
    },
    entfernen: async () => {
      if (!(await window.APP.frage({ titel: "Alles entfernen?", text: "Paket, Notizen und Status verschwinden von diesem Gerät. Was du noch nicht an den PC gegeben hast, ist dann weg.", ja: "Entfernen", nein: "Abbrechen", rot: true }))) return;
      await T.leeren(); location.reload();
    },
  };
  window.EINGABEN = { einstellungen, titel, TU, FORM: {}, uebernimm() {}, sucheZeigen() {}, dateiLesen };
})();
