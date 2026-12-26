// Ansichten: bauen aus dem Zustand der App die Seiten. Nur HTML, Klicks und Speichern stehen in app.js.
(function () {
  "use strict";
  const B = window.BAU, H = window.HILFE, Z = window.ZEICHEN, RECHT = window.RECHT, P = window.PLATZ;
  const { S, NB, t, BREIT, versteckt, mehrzahl, objekt, plzOrt, adresseVoll, statusName, istChance, stichtag, statusMarke, betrag, lagefeld, ortsname, jpeg, vorschaubild, bandBild, preisband, LEGENDE,
    zuschlagZeile, bedingung, trefferZeile, mietmarke, fristListe, paar, gruppe, meldung, weiter, hinaus, handlung, segmente } = B;

  const BEREICHE = [["heute", "Heute"], ["treffer", "Treffer"], ["fristen", "Fristen"], ["archiv", "Archiv"]];
  const TITEL = { heute: "Heute", treffer: "Treffer", fristen: "Fristen", archiv: "Archiv", einstellungen: "Einstellungen" };
  const VORGEMERKT = ["beobachten", "besichtigen", "bieten"];
  const tagZeichen = () => Number(S.D.heute.slice(8));
  const rund = (tu, name, symbol, klasse = "", wert = "") => `<button type="button" class="rund glas ${klasse}" data-tu="${tu}" data-wert="${wert}" aria-label="${name}" title="${name}">${Z(symbol)}</button>`;

  // ---------- Was gerade in der Liste steht ----------
  const imProfil = o => !S.profil || o.profil === S.profil, inSicht = o => (S.sicht === "chancen") === istChance(o);
  const nahe = () => S.D.objekte.filter(o => imProfil(o) && inSicht(o)), weite = () => S.D.weit.filter(o => imProfil(o) && inSicht(o));
  const nachFrist = l => [...l].sort((a, b) => (H.stichtag(a).datum || "9").localeCompare(H.stichtag(b).datum || "9") || a.nr - b.nr);
  function gruppen() {
    const l = nahe(); if (S.sicht !== "chancen") return H.gruppen(l);
    return l.length ? [{ stufe: "", titel: "Nach Frist", objekte: nachFrist(l) }] : [];
  }
  const reihenfolge = () => [...gruppen().flatMap(g => g.objekte), ...(S.offen.has("weit") ? weite() : [])];
  const profilZahl = id => S.D.objekte.filter(o => !id || o.profil === id).length;
  const sichtZahl = sicht => S.D.objekte.filter(o => imProfil(o) && (sicht === "chancen") === istChance(o)).length;
  // Unter „Alle“ steht jedes Objekt einmal, auch wenn es bei mehreren Suchprofilen ausgeschieden ist
  const ausgeschieden = () => S.D.ausgeschieden.filter(imProfil).filter((a, i, l) => S.profil || l.findIndex(b => b.id === a.id) === i);
  // Am iPhone steht die Wahl des Suchprofils nur bei den Treffern. Eine Frist darf dort nie still fehlen.
  const gefiltert = f => { const o = objekt(f.id); return !!o && (!BREIT.matches || imProfil(o)); };
  const alleFristen = () => S.D.fristen.filter(gefiltert);
  const vorgemerkt = f => VORGEMERKT.includes(objekt(f.id).status);
  const gezeigteFristen = () => alleFristen().filter(f => !S.nurVorgemerkt || vorgemerkt(f));
  // „Heute“ nennt, was zählt: Vorgemerktes und alles, was sich rechnen kann. Der Rest steht unter „Fristen“.
  const wichtigeFristen = () => { const l = alleFristen(), w = l.filter(f => vorgemerkt(f) || objekt(f.id).stufe !== "zuwenig"); return w.length ? w : l; };

  const sichtWahl = () => segmente("Art der Treffer", "sicht", [["termine", "Termine", sichtZahl("termine")], ["chancen", "Chancen", sichtZahl("chancen")]], S.sicht);
  const profile = () => [[null, "Alle"], ...S.D.profile.map(p => [p.id, p.name])];
  const profilWahl = () => (S.D.profile.length < 2 ? "" : `<div class="wahl" role="group" aria-label="Suchprofil">${profile().map(([id, name]) =>
    `<button type="button" data-tu="profil" data-wert="${t(id ?? "")}" aria-pressed="${S.profil === id}">${t(name)}<span class="zahl">${profilZahl(id)}</span></button>`).join("")}</div>`);

  // ---------- Treffer ----------
  // Lange Listen am Ende werden erst beim Aufklappen gebaut.
  const klappe = (id, titel, zahl) => (zahl ? `<details class="gruppe aus" data-klappe="${id}"${S.offen.has(id) ? " open" : ""}><summary><span>${titel}</span><span class="zahl">${zahl}</span>${Z("ab")}</summary><div class="klappe">${S.offen.has(id) ? KLAPPE[id]() : ""}</div></details>` : "");
  const KLAPPE = {
    weit: () => `<ul class="zellen">${weite().map(trefferZeile).join("")}</ul>`,
    aus: () => `<ul class="zellen">${ausgeschieden().map(a => `<li><a class="aus-zeile" href="${t(a.link)}" target="_blank" rel="noopener noreferrer"><span class="az-text"><strong>${t(a.adresse)}</strong><span>${t([plzOrt(a), a.termin && H.datum(a.termin), a.neu && "neu"].filter(Boolean).join(", "))}</span><b>${t(a.grund)}</b><small>${t(a.quelle)}</small></span>${Z("hinaus")}</a></li>`).join("")}</ul>`,
    vorbei: () => `<ul class="zellen">${S.D.erledigt.map(a => `<li><a class="aus-zeile" href="${t(a.link)}" target="_blank" rel="noopener noreferrer"><span class="az-text"><strong>${t(a.adresse || a.titel)}</strong><span>${t([a.ort, a.datum && H.datum(a.datum)].filter(Boolean).join(", "))}</span><b>${t(a.text)}</b><small>${statusName(a.status)}</small></span>${Z("hinaus")}</a></li>`).join("")}</ul>`,
  };
  function leer() {
    if (!S.D.profile.length) return meldung("lupe", "Noch kein Suchprofil", "Ohne Suchprofil weiß die App nicht, was zu dir passt.", "", `<button type="button" class="knopf" data-geh="einstellungen">Einstellungen öffnen</button>`);
    if (S.sicht === "chancen") return meldung("haken", "Derzeit keine Chancen", "Kein Zuschlag lässt sich gerade überbieten, und es läuft kein schriftliches Anbot.");
    return meldung("haken", "Keine Treffer", "Kein Edikt passt zu diesem Suchprofil. Was knapp daneben liegt, steht unter „Ausgeschieden“.");
  }
  function trefferListe() {
    const g = gruppen();
    return (g.map(g => `<section class="gruppe"><h2 class="stufe">${g.stufe ? Z(g.stufe, "st-" + g.stufe) : ""}${g.titel}<span class="zahl">${g.objekte.length}</span></h2><ul class="zellen">${g.objekte.map(trefferZeile).join("")}</ul></section>`).join("") || leer()) +
      klappe("weit", "Weiter entfernt", weite().length) + (S.sicht === "termine" ? klappe("aus", "Ausgeschieden", ausgeschieden().length) + klappe("vorbei", "Vorgemerkt, aber vorbei", S.D.erledigt.length) : "");
  }
  const treffer = () => (S.alsKarte ? `<h1 class="nur-vorlesen">Treffer auf der Karte</h1><div class="karte-voll"><div class="karte-gross" data-karte></div><div class="kv-oben">${sichtWahl()}${profilWahl()}</div><div class="kv-wahl" aria-live="polite">${kartenwahl()}</div></div>`
    : `<header class="gross-titel"><h1>Treffer</h1></header>${sichtWahl()}${profilWahl()}${LEGENDE}<div id="liste">${trefferListe()}</div>`);
  const kartenwahl = () => { const o = objekt(S.gewaehlt); return o && nahe().includes(o) ? `<ul class="zellen">${trefferZeile(o)}</ul>` : ""; };

  // ---------- Fristen ----------
  function monate() {
    const m = new Map(); gezeigteFristen().forEach(f => { const k = H.monat(f.datum); m.set(k, [...(m.get(k) || []), f]); });
    if (!m.size) return S.nurVorgemerkt ? meldung("beobachten", "Nichts vorgemerkt", "Hier stehen die Fristen der Treffer, die du beobachtest, besichtigst oder ersteigern willst.") : meldung("haken", "Keine Frist offen", "Zu keinem Treffer steht ein Termin an.");
    return [...m].map(([name, liste]) => `<section class="gruppe"><h2>${name}<span class="zahl">${liste.length}</span></h2>${fristListe(liste)}</section>`).join("");
  }
  const kalendersatz = () => (S.einst.kalender === "adresse" ? "Im Kalender steht die Adresse. Neutrale Namen stellst du in den Einstellungen ein." : "Im Kalender heißen sie nur „Termin“ mit Nummer, ohne Adresse.");
  function fristen() {
    const alle = alleFristen(), n = gezeigteFristen().length;
    return `<header class="gross-titel"><h1>Fristen</h1></header><div class="fr-kopf">${segmente("Welche Fristen", "vorgemerkt", [["", "Alle", alle.length], ["ja", "Vorgemerkt", alle.filter(vorgemerkt).length]], S.nurVorgemerkt ? "ja" : "")}
      <div class="fr-kalender"><button type="button" class="knopf" data-tu="kalender"${n ? "" : " disabled"}>${Z("kalender")}${n === 1 ? "Eine Frist" : `${n} Fristen`} in den Kalender</button><p>${kalendersatz()}</p></div></div>
      <div class="monate">${monate()}</div>`;
  }

  // ---------- Heute ----------
  const kurzTag = s => { const n = H.tage(s); return n === 0 ? "heute" : n === -1 ? "gestern" : H.datum(s); };
  const seitTag = s => { const n = H.tage(s); return n === 0 ? "heute" : n === -1 ? "gestern" : H.datumLang(s).split(", ")[1]; };
  function datenStand() {
    const a = S.D.abruf, n = H.tage(a.am);
    return `Daten ${n === 0 ? "von heute" : n === -1 ? "von gestern" : `vom ${H.datum(a.am).split(NB)[1]}`}, ${H.zeit(a.am)} · ${mehrzahl(a.edikte, "Edikt", "Edikte")}`;
  }
  const einrichten = () => { const l = P.fehlendes?.() || []; return l.length ? gruppe("Noch einzurichten", `<ul class="zellen">${l.map(([ziel, name, satz]) => weiter(`einstellungen/${ziel}`, name, "", satz)).join("")}</ul>`, "einrichten") : ""; };
  function hinweise() {
    const a = S.D.abruf, alt = -H.tage(a.am), aus = [];
    if (alt >= 21) aus.push(meldung("uhralt", `Daten sind ${alt} Tage alt`, "Seither neue Edikte und Zuschläge fehlen.", P.zuAlt));
    if (S.ausSicherung?.length) aus.push(meldung("stoerung", "Eine Datei war beschädigt", "Gezeigt wird die Sicherung davor. Es kann etwas fehlen, was zuletzt dazukam.", P.beschaedigt));
    return aus.join("");
  }
  function dringend(f) {
    const o = objekt(f.id), mitBild = o.klein && o.bilder[0];
    return `<a class="dringend" href="#" data-obj="${o.id}">${mitBild ? `<span class="bild"><img src="${jpeg(o.klein)}" data-gross="${o.nr}|0" alt=""></span>` : lagefeld(o)}
      <span class="dr-text"><strong>${t(f.art)} ${H.abstand(f.datum)}</strong>
      <span class="dr-ort">${H.datum(f.datum)}${f.zeit ? ", " + H.zeit(f.datum + "T" + f.zeit) : ""}${NB}· ${t(o.adresse)}, ${t(o.ort)}</span>
      <span class="dr-was">${t(f.text)}</span>
      <span class="tr-band">${bandBild(H.band(o))}<span class="tr-betrag">${versteckt("Mein Höchstgebot ")}${betrag(o)}<small aria-hidden="true">mein Höchstgebot</small></span></span>${zuschlagZeile(o)}</span></a>`;
  }
  const KURZ = 8;
  function neues() {
    const seit = S.D.seit;
    if (!seit) return `<section class="gruppe"><h2>Erster Abruf</h2>${meldung("haken", "Alles geladen", `${mehrzahl(S.D.abruf.treffer, "Treffer", "Treffer")} in ${mehrzahl(S.D.abruf.edikte, "Edikt", "Edikten")}. Ab dem nächsten Abruf steht hier, was neu ist.`)}</section>`;
    const vorbei = S.D.erledigt.filter(a => a.datum >= seit.slice(0, 10)), liste = S.D.aenderungen.filter(a => { const o = objekt(a.id); return o && (!BREIT.matches || imProfil(o)); });
    if (!liste.length && !vorbei.length) return `<section class="gruppe"><h2>Neu und geändert</h2>${meldung("haken", "Nichts Neues", `Seit ${seitTag(seit)} hat sich bei ${S.profil && BREIT.matches ? "diesem Suchprofil" : "deinen Treffern"} nichts geändert.`)}</section>`;
    const zeilen = [...vorbei.map(a => `<li><a class="neu" href="${t(a.link)}" target="_blank" rel="noopener noreferrer"><span class="bild"><span class="ohne-lage">${Z(a.status)}</span></span><span class="nu-text"><span class="nu-kopf"><strong>${t(a.ort || a.adresse)}</strong><span>${kurzTag(a.datum)}</span></span><span class="nu-was"><b>${t(a.adresse || a.titel)}.</b> ${t(a.text)}</span></span></a></li>`),
      ...liste.map(a => { const o = objekt(a.id); return `<li><a class="neu" href="#" data-obj="${a.id}">${vorschaubild(o)}<span class="nu-text"><span class="nu-kopf"><strong>${t(o.ort || o.adresse)}</strong><span>${a.art === "neu" ? "<b>Neu</b>, " : versteckt("Geändert, ")}${kurzTag(a.datum)}</span></span><span class="nu-was"><b>${t(a.titel)}.</b> ${t(a.text)}</span></span></a></li>`; })];
    const alle = S.offen.has("neues") || zeilen.length <= KURZ + 2;
    return `<section class="gruppe"><h2>Neu und geändert<small>seit ${seitTag(seit)}</small></h2><ul class="zellen">${(alle ? zeilen : zeilen.slice(0, KURZ)).join("")}</ul>${alle ? "" : `<button type="button" class="mehr" data-tu="alles" data-wert="neues">Alle ${zeilen.length} zeigen${Z("ab")}</button>`}</section>`;
  }
  const alleFristenLink = () => `<a class="mehr" href="#" data-geh="fristen">Alle ${alleFristen().length} Fristen${Z("rechts")}</a>`;
  function heute() {
    const f = wichtigeFristen();
    return `<header class="gross-titel"><p>${H.datumLang(S.D.heute)}</p><h1>Heute</h1><p class="stand">${t(datenStand())}</p></header>${hinweise()}
      <section><h2 class="nur-vorlesen">Nächste Frist</h2>${f.length ? dringend(f[0]) : meldung("haken", "Keine Frist offen", "Zu keinem Treffer steht ein Termin an.")}</section>${einrichten()}${neues()}
      ${f.length > 1 ? `<section class="gruppe"><h2>Weitere Fristen</h2>${fristListe(f.slice(1, 4))}${alleFristenLink()}</section>` : ""}`;
  }

  // ---------- Objekt ----------
  const kartenLink = o => "https://maps.apple.com/?q=" + encodeURIComponent(adresseVoll(o));
  const GENAU = { adresse: "auf die Adresse genau", grundstück: "auf das Grundstück genau", straße: "nur auf die Straße genau", ort: "nur auf den Ort genau" };
  const bildname = (b, i) => (b.art === "foto" ? `Foto ${i + 1}` : b.art === "grundriss" ? "Grundriss" : b.art === "lageplan" ? "Lageplan" : `Bilder aus dem Gutachten, S. ${b.s}`);
  // Fotos aus dem Edikt. Gibt es keine, die Bildseiten des Gutachtens.
  const bilderVon = o => { const l = o.bilder.map((b, nr) => ({ ...b, nr })), f = l.filter(b => b.art === "foto"); return { fotos: f.length ? f : l.filter(b => b.art === "seite"), plaene: l.filter(b => b.art !== "foto" && b.art !== "seite") }; };
  function fotos(o) {
    const { fotos: f } = bilderVon(o);
    if (!f.length) return `<div class="kein-foto">${lagefeld(o)}<p>${o.gelesen ? "Kein Foto gefunden." : "Fotos und Gutachten lädt der nächste Abruf."}${o.lage ? ` Die Karte ist ${GENAU[o.lage.genau] || "nur ungefähr"}.` : " Auch die Lage ist unbekannt."}</p></div>`;
    return `<div class="foto-rahmen"><div class="fotos" role="group" aria-label="Fotos">${f.map((b, i) => `<button type="button" class="bild" data-tu="bild" data-wert="fotos|${i}" style="aspect-ratio:${b.b}/${b.h}" aria-label="${t(bildname(b, i))}, ${i + 1} von ${f.length}, groß ansehen"><img data-bild="${b.nr}" alt="" decoding="async" hidden></button>`).join("")}</div>
      ${BREIT.matches ? `<button type="button" class="rund glas fr-links" data-tu="fotos" data-wert="-1" aria-label="Fotos zurück" hidden>${Z("links")}</button><button type="button" class="rund glas fr-rechts" data-tu="fotos" data-wert="1" aria-label="Weitere Fotos" hidden>${Z("rechts")}</button>` : ""}</div>`;
  }
  function kopf(o) {
    const s = stichtag(o);
    return `<header class="ob-kopf"><h1>${t(o.adresse)}</h1><p class="ob-ort">${t(plzOrt(o))}</p><p class="ob-kurz">${t(o.titel + " · " + o.kurz)}</p>
      ${s.datum ? `<p class="ob-tag"><b>${s.vor}${H.termin(s.datum)}</b><span>${H.abstand(s.datum)}</span></p>` : ""}${mietmarke(o)}${P.imKopf?.(o) || ""}</header>`;
  }
  function preis(o) {
    const b = H.band(o), fehlt = b.mein.wert == null, ziel = P.wohin?.(o);
    return `<section class="preis zellen"><h2><i class="bd-punkt${fehlt ? " leer" : ""}"></i>Mein Höchstgebot</h2>
      <p class="betrag">${!fehlt ? H.euro(b.mein.wert) : o.anteil ? "Keines" : "Noch keines"}</p>
      <p class="urteil">${Z(b.stufe, "st-" + b.stufe)}<span>${t(b.satz)}${b.mein.lage === "darueber" ? ` Es liegt über dem ${t(b.rechts.text)}.` : ""}</span></p>${ziel ? `<button type="button" class="knopf" data-geh="einstellungen/${ziel}">In den Einstellungen eintragen</button>` : ""}${preisband(b)}</section>`;
  }
  const kurzurteil = o => `<section class="kurz"><h2 class="nur-vorlesen">Kurzurteil</h2><p>${t(o.kurzurteil)}</p><dl class="fuer-gegen">${[["plus", "Dafür", o.dafuerAlle, o.dafuer], ["minus", "Dagegen", o.dagegenAlle, o.dagegen]].map(([z, name, alle, eins]) =>
    `<div><dt>${Z(z)}${name}</dt>${(alle.length ? alle : [eins]).map(x => `<dd>${t(x)}</dd>`).join("")}</div>`).join("")}</dl></section>`;
  const euro = w => (w == null ? "nicht gefunden" : H.euro(w));
  function termin(o) {
    const z = [], zeitraum = b => `${H.termin(b.von)}${b.bis ? " bis " + H.zeit(b.bis) : ""}`; let titel = "Versteigerung", gross, wichtig = "";
    if (o.ueberbot) {
      const u = o.ueberbot; titel = "Überbot"; gross = ["bis " + H.datum(u.bis), H.abstand(u.bis)];
      if (u.bis !== u.ende) wichtig = `Die Frist endet am ${H.datum(u.ende)}, sicher ist der Werktag davor.`; // was ein Überbot bedeutet, steht gleich darunter bei den Warnungen
      z.push(paar("Überbot ab", H.euro(u.ab), "Meistbot plus 25\u00a0%"), paar("Sicherheit", H.euro(u.sicherheit), "binnen sieben Tagen nach Aufforderung"), paar("Zuschlag", H.euro(u.meistbot), u.bekannt ? "bekannt gemacht am " + H.datum(u.bekannt) : ""));
    } else if (o.anbot) {
      titel = "Schriftliches Anbot"; gross = ["bis " + H.datum(o.anbot.bis), H.abstand(o.anbot.bis)];
      wichtig = "Das Anbot muss im verschlossenen Kuvert beim Gericht einlangen.";
      z.push(paar("Mindestanbot", euro(o.anbot.ab)), paar("Öffnung der Anbote", o.anbot.oeffnung ? H.termin(o.anbot.oeffnung) : "nicht gefunden", o.anbot.oeffnung ? H.abstand(o.anbot.oeffnung) : ""), paar("Vadium", euro(o.vadium), "nur bei höchstem Anbot, 14 Tage ab Aufforderung"));
    } else if (o.termin) {
      gross = [H.termin(o.termin), H.abstand(o.termin)];
      if (o.terminAlt) z.push(paar("Verschoben", H.verschoben(o)));
      z.push(paar("Vadium", euro(o.vadium), "als Sparurkunde, 10\u00a0% des Schätzwerts"));
    } else gross = ["Kein Termin", "laut Edikt"];
    const b = o.besichtigung; if (b?.von) z.push(paar("Besichtigung", zeitraum(b), b.vorbei ? "vorbei" : H.abstand(b.von)));
    z.push(`<div class="fakt"><dt>Gericht</dt><dd><p>${t(o.gericht)}</p>${o.saal ? `<small>${t(o.saal)}</small>` : ""}</dd></div>`);
    return gruppe(titel, `<div class="zellen"><p class="stichtag"><b>${gross[0]}</b><span>${gross[1]}</span></p>${wichtig ? `<p class="wichtig">${Z("hinweis")}<span>${t(wichtig)}</span></p>` : ""}<dl>${z.join("")}</dl></div>`);
  }
  const wortlaut = z => (z ? `<details class="zitat"><summary>Wortlaut${Z("ab")}</summary><p>„${t(z)}“</p></details>` : "");
  const STUFE = { stopp: "Stopp", achtung: "Achtung", hinweis: "Hinweis" };
  const warnungen = o => (o.warnungen.length ? gruppe(`Warnungen<span class="zahl">${o.warnungen.length}</span>`, `<ul class="zellen">${o.warnungen.map(w =>
    `<li class="warnung ${w.stufe}">${Z(w.stufe)}<div><strong>${t(w.titel)}</strong><p>${t(w.text)}</p><small>${STUFE[w.stufe]}${w.quelle ? " · " + t(w.quelle) : ""}</small>${wortlaut(w.zitat)}</div></li>`).join("")}</ul>`)
    : gruppe("Warnungen", meldung("haken", "Keine Warnung gefunden", o.gelesen ? "Das ersetzt nicht das Lesen des Gutachtens." : "Das Gutachten ist noch nicht gelesen.")));
  const schritte = o => o.ablauf.map(a => `<li><button type="button" class="schritt" role="checkbox" aria-checked="${a.erledigt}" data-tu="schritt" data-wert="${a.id}"${a === H.naechster(o) ? " data-naechster" : ""}>
    <span class="sr-kreis">${Z(a.erledigt ? "erledigt" : "offen")}</span><span class="sr-text">${t(a.text)}${a.zusatz ? `<small>${t(a.zusatz)}</small>` : ""}</span><span class="sr-tag">${a.datum ? H.datum(a.datum) : ""}</span></button></li>`).join("");
  const checkliste = o => gruppe("Checkliste", `<ul class="zellen" data-schritte="${o.id}">${schritte(o)}</ul>`);
  const notiz = o => gruppe(`<label for="notiz">Notiz</label>`, `<form autocomplete="off"><textarea class="zellen notiz" id="notiz" data-notiz="${o.id}" rows="2" placeholder="Notiz schreiben" spellcheck="false" writingsuggestions="false" autocomplete="off" data-ms-editor="false" maxlength="5000">${t(o.notiz)}</textarea></form>`);

  // Ertragswert: vier Felder und das Ergebnis. Leere Felder zeigen grau, womit gerechnet wird. Beim Tippen ändert app.js nur [data-ertragswert].
  function ertrag(o) {
    const e = o.ertrag; if (!e) return "";
    const v = e.vorgabe, n = o.fakten.nutzung, laut = f => `laut Gutachten${f?.s ? ` S.${NB}${f.s}` : ""}`, still = 'autocomplete="off" spellcheck="false" data-ms-editor="false"';
    const feld = (k, name, zusatz, ein, einheit = "", weg = false) => `<li class="eingabe"${weg ? " hidden" : ""}><label for="ew-${k}"><span class="ei-name">${name}<small>${zusatz}</small></span></label><span class="ei-feld"><input id="ew-${k}" data-ertrag="${k}" aria-describedby="ew-${k}f" ${still} ${ein}>${einheit ? `<span class="ei-einheit">${einheit}</span>` : ""}</span><p class="ei-fehler" id="ew-${k}f" role="alert" hidden></p></li>`;
    const zahl = (w, platz) => `type="text" inputmode="decimal" maxlength="10" value="${w == null ? "" : H.knapp(w, 2)}" placeholder="${platz == null ? "fehlt" : H.knapp(platz, 2)}"`;
    return gruppe("Ertragswert", `<form class="zellen" autocomplete="off" novalidate><ul>${feld("miete", "Marktmiete", `netto im Monat${v ? `, Vorschlag: ${t(v.text)}` : ""}`, zahl(e.eigen.miete, v?.wert), "€/m²")}
      ${e.fragBis ? feld("bis", "Vermietet bis", e.bisVorgabe ? laut(n) : "leer heißt: ab sofort frei", `type="date" min="2000-01-01" max="2099-12-31" value="${e.eigen.bis || e.bisVorgabe || ""}"`) + feld("jetzt", "Miete bis dahin", `netto im Monat${e.jetztVorgabe == null ? "" : `, ${laut(e.jetztQuelle)}`}`, zahl(e.eigen.jetzt, e.jetztVorgabe), "€", !e.fragJetzt) : ""}
      ${feld("zins", "Kapitalisierungs\u00adzinssatz", t(e.zinsVorgabe.text || "im Jahr"), zahl(e.eigen.zins == null ? null : e.eigen.zins * 100, e.zinsVorgabe.wert * 100), "%")}</ul><div data-ertragswert aria-live="polite">${ertragWert(o)}</div></form><p class="beispiel" data-ertragsatz>${ertragSatz(o)}</p>`);
  }
  function ertragWert(o) {
    const e = o.ertrag, satz = (z, s) => `<p class="wichtig">${Z(z)}<span>${t(s)}</span></p>`; if (e.fehlt) return satz("fehlt", e.fehlt);
    const sw = o.paket ? null : o.preis.schaetzwert, d = sw ? Math.round((e.wert / sw - 1) * 100) : 0;
    return `<dl>${paar("Ertragswert", H.euro(e.wert), `${H.rund(e.genau / o.wfl)}/m²`, "summe")}${sw ? paar(t(o.preis.basis || "Schätzwert"), H.euro(sw), d ? `Der Ertragswert liegt ${H.zahl(Math.abs(d))}${NB}% ${d > 0 ? "darüber" : "darunter"}.` : "Der Ertragswert liegt gleichauf.") : ""}</dl>
      ${e.hinweise.map(s => satz("hinweis", s)).join("")}`;
  }
  const ertragSatz = o => (o.ertrag.fehlt ? "" : t(`${o.ertrag.satz} Vereinfacht: ohne Restwert des Grundanteils, Sanierung und Nebenkosten.`));

  // Wie das Gutachten rechnet, kurz und je m². Steht dort kein Rechenweg, bleibt der Schätzwert je m².
  function wertermittlung(o) {
    if (o.art !== "wohnung" || o.paket) return "";
    const b = o.fakten.bewertung, sw = o.anteil ? null : o.preis.schaetzwert, m2 = w => `${H.rund(w)}/m²`, je = w => (o.wfl ? m2(w / o.wfl) : ""), seite = x => `S.${NB}${x.s}`; if (!b && !(sw && o.wfl)) return "";
    const da = Object.fromEntries((b?.teile || []).map(x => [x.k, x])), quelle = (x, s) => [s, x.d ? `Gutachten${NB}${x.d}` : "", seite(x)].filter(Boolean).join(", "), zeilen = [];
    if (sw && o.wfl) zeilen.push(paar(`${t(o.preis.basis || "Schätzwert")} je m²`, je(sw), `${H.euro(sw)} für ${H.flaeche(o.wfl)}`, "summe"));
    for (const [k, s] of [["preis", "Ansatz für die Wohnfläche"], ["boden", "je m² Nutzfläche"], ["herstellung", "neu gebaut, ohne Abschlag fürs Alter"]]) if (da[k]) zeilen.push(paar(REGELN.WERTE[k], m2(da[k].w), quelle(da[k], s)));
    if (da.rohertrag) zeilen.push(paar("Angesetzte Miete", o.wfl ? `${H.euro(Math.round(da.rohertrag.w / 12 / o.wfl * 100) / 100)}/m²` : H.rund(da.rohertrag.w / 12), quelle(da.rohertrag, "netto im Monat")));
    if (da.zins) zeilen.push(paar("Kapitalisierungs\u00adzinssatz", H.prozent(da.zins.w, 2), quelle(da.zins, da.rest ? `auf ${H.zahl(da.rest.w)}${NB}Jahre Restnutzungsdauer` : "")));
    else if (da.rest) zeilen.push(paar("Restnutzungsdauer", `${H.zahl(da.rest.w)}${NB}Jahre`, quelle(da.rest, "")));
    for (const k of ["vergleichswert", "ertragswert", "sachwert"]) if (da[k]) zeilen.push(paar(REGELN.WERTE[k], H.rund(da[k].w), quelle(da[k], je(da[k].w))));
    return gruppe("Berechnung im Gutachten", `<dl class="zellen" data-wertermittlung>${zeilen.join("")}</dl>${b ? "" : `<p class="beispiel">${o.gelesen ? "Der Rechenweg wurde im Gutachten nicht gefunden." : "Das Gutachten ist noch nicht gelesen."}</p>`}`);
  }

  function rechnung(o) {
    const v = o.vergleich, m2 = w => `${H.rund(w)}/m²`, zeilen = o.rechnung.zeilen;
    const summe = n => /bleibt|Höchstgebot|Leistbar/.test(n) ? "summe" : "";
    return gruppe("Rechnung", (zeilen.length ? `<dl class="zellen">${zeilen.map(([n, w, zusatz]) => paar(t(n), t(w).replace(/ /g, NB), t(zusatz), summe(n))).join("")}</dl>` : meldung(o.preis.hoechstgebot == null ? "fehlt" : "hinweis", o.rechnung.titel, t(o.rechnung.text), "", P.wohin?.(o) ? `<button type="button" class="knopf" data-geh="einstellungen/${P.wohin?.(o)}">In den Einstellungen eintragen</button>` : "")) +
        (zeilen.length && o.rechnung.text ? `<p class="beispiel">${t(o.rechnung.text)}</p>` : ""), "", zeilen.length ? t(o.rechnung.titel) : "") +
      (o.paket ? gruppe("Paket", `<dl class="zellen">${o.paket.map(p => paar(t(p.titel), euro(p.schaetzwert), p.id === o.id ? "dieses Objekt" : "")).join("")}</dl>`, "", "Nur gemeinsam zu haben. Geringstes Gebot und Schätzwert gelten für alles zusammen.") : "") +
      (v ? gruppe("Preis je m² im Vergleich", `<dl class="zellen">${paar("Durchschnitt im Bezirk", m2(v.wert), `Wohnungen ${v.groesse}, Baujahr ${v.alter}, ${v.aussen ? "mit" : "ohne"} Außenfläche${v.zusammengefasst ? ", mehrere Bezirke zusammengefasst" : ""}`)}${v.schaetzwert ? paar(t(o.preis.basis), m2(v.schaetzwert)) : ""}${v.geringstes ? paar("Geringstes Gebot", m2(v.geringstes)) : ""}${v.mein ? paar("Mein Höchstgebot", m2(v.mein), "", "summe") : ""}</dl><p class="beispiel">${t(v.quelle)}. Ein Durchschnitt sagt wenig über Zustand und Lage dieser Wohnung.</p>`) : "");
  }
  const flaechen = o => gruppe("Flächen", o.flaechen.length ? `<ul class="zellen">${o.flaechen.map(f => fakt(t(f.art), H.flaeche(f.wert), f.stand, [f.zusatz, f.quelle].filter(Boolean).join(" · "), f.zitat)).join("")}</ul>` : meldung("fehlt", "Keine Fläche gefunden", "Weder im Edikt noch im Gutachten."));
  const stand = (s, quelle) => (s === "ungeklärt" ? `<span class="fk-stand">${Z("ungeklaert")}ungeklärt</span>` : s === "nicht gefunden" ? `<span class="fk-stand">${Z("fehlt")}nicht gefunden</span>` : "") + (quelle ? `<span>${t(quelle)}</span>` : "");
  // Der Wortlaut aus Edikt oder Gutachten steht hinter einem Tipp auf die Zeile
  function fakt(name, wert, st, quelle, zitat) {
    const inhalt = `<span class="fk-text"><span class="fk-name">${name}</span>${wert === "nicht gefunden" ? "" : `<span class="fk-wert">${t(wert)}</span>`}<small>${stand(st, quelle)}</small></span>`;
    return `<li class="fakt">${zitat ? `<details class="fk-mehr"><summary>${inhalt}${Z("ab")}</summary><p>„${t(zitat)}“</p></details>` : inhalt}</li>`;
  }
  const fakten = o => [...new Set(o.angaben.map(f => f.gruppe))].map(n => gruppe(t(n), `<ul class="zellen">${o.angaben.filter(f => f.gruppe === n).map(f => fakt(t(f.name), f.wert, f.stand, f.quelle, f.zitat)).join("")}</ul>`)).join("");
  const lasten = o => gruppe("Lasten im Wortlaut", `<div class="zellen wortlaut">${o.lasten.stand === "nicht gefunden" ? `<small>${stand("nicht gefunden", "")}</small><p>Das Edikt nennt keine Lasten, die du übernehmen müsstest. Im Zweifel beim Gericht nachfragen.</p>` : `<p>${t(o.lasten.text)}</p><small>${t(o.lasten.quelle)}</small>`}</div>`);
  const plaene = o => {
    const { plaene: p } = bilderVon(o);
    return p.length ? gruppe(p.length === 1 ? bildname(p[0], 0) : "Pläne", `<div class="plaene">${p.map((b, i) => `<button type="button" class="plan" data-tu="bild" data-wert="plaene|${i}" aria-label="${t(bildname(b, i))} groß ansehen"><span class="bild"><img data-bild="${b.nr}" alt="" decoding="async" hidden></span><span>${t(bildname(b, i))}${Z("lupe")}</span></button>`).join("")}</div>`) : "";
  };
  const koordinaten = o => (o.lage ? `${o.lage.lat.toFixed(5)}, ${o.lage.lon.toFixed(5)}` : "");
  const lageTeil = o => gruppe("Lage", `${bilderVon(o).fotos.length || !BREIT.matches ? lagefeld(o) : ""}<ul class="zellen wege">${o.lage ? handlung("kopieren", "Koordinaten kopieren", "kopieren", "koordinaten") : ""}${hinaus(kartenLink(o), "In Karten öffnen")}</ul>`, "", o.lage ? `${t(ortsname(o))}, ${GENAU[o.lage.genau] || "nur ungefähr"}` : "Die Gemeinde ließ sich nicht bestimmen.");
  function edikt(o) {
    const g = o.grundbuch;
    return gruppe("Edikt", `<dl class="zellen">${paar("Aktenzeichen", t(o.az))}${paar("Grundbuch", `EZ ${t(g.ez || "?")}`, `KG ${t(g.kg || "?")}${g.blnr ? `, BLNr ${t(g.blnr)}` : ""}`)}${paar("Suchprofil", t(S.D.profil[o.profil]?.name || "keines"), `Passung: ${t(o.passung)}`)}${paar("Gutachten", ...H.gutachten(o))}${o.luecken.length ? paar("Beim Lesen", "unvollständig", t(o.luecken.join(". "))) : ""}</dl>
      <ul class="zellen wege">${hinaus(o.link, H.zumEdikt(o))}${handlung("kopieren", "Frage für Claude kopieren", "kopieren", "frage")}</ul><p class="beispiel">Die Frage enthält nur den öffentlichen Link, keine deiner Zahlen.</p>`);
  }
  const frage = o => `Lies bitte dieses gerichtliche Edikt und das Gutachten, das dort verlinkt ist: ${o.link}\n\nWas sollte ich vor dem Bieten wissen? Nenne Mietverhältnisse, Rechte und Lasten, Mängel, offene Kosten und alles Ungewöhnliche. Gib zu jeder Aussage Dokument und Seite an. Was nicht drinsteht, nenne „nicht gefunden“. Rate nichts und nenne keine Namen von Privatpersonen.`;

  // iPhone: Handeln steht auf der Seite, Nachlesen hat eigene Unterseiten. PC: links handeln, rechts nachlesen.
  const UNTERSEITEN = { rechnung: ["Rechnung", rechnung], fakten: ["Flächen und Fakten", o => flaechen(o) + fakten(o)], lasten: ["Lasten im Wortlaut", lasten], lage: ["Lage", lageTeil], edikt: ["Edikt", edikt] };
  function nachlesen(o) {
    const da = o.angaben.filter(a => a.stand === "gefunden").length, l = o.lasten;
    return gruppe("Nachlesen", `<ul class="zellen">${weiter("objekt/rechnung", "Rechnung", o.preis.hoechstgebot == null ? betrag(o) : H.rund(o.preis.hoechstgebot))}${weiter("objekt/fakten", "Flächen und Fakten", `${da} von ${o.angaben.length}`)}${weiter("objekt/lasten", "Lasten", l.keine ? "keine" : l.stand ? "nicht gefunden" : "zu übernehmen")}${weiter("objekt/lage", "Lage", t(o.lage ? ortsname(o) : "unbekannt"))}${weiter("objekt/edikt", "Edikt", t(o.az))}</ul>`);
  }
  function objektblatt(o) {
    const teile = !BREIT.matches ? termin(o) + ertrag(o) + wertermittlung(o) + warnungen(o) + checkliste(o) + notiz(o) + plaene(o) + nachlesen(o)
      : `<div class="ob-spalten"><div>${termin(o)}${ertrag(o)}${wertermittlung(o)}${warnungen(o)}${checkliste(o)}${notiz(o)}${plaene(o)}${lageTeil(o)}</div><div>${rechnung(o)}${flaechen(o)}${fakten(o)}${lasten(o)}${edikt(o)}</div></div>`;
    return `<article class="objekt" data-blatt="${o.id}">${fotos(o)}<div class="ob-haupt">${kopf(o)}${preis(o)}${kurzurteil(o)}</div>${teile}</article>`;
  }
  const unterseite = (titel, inhalt, zusatz = "") => `<header class="gross-titel unterseite">${BREIT.matches ? `<button type="button" class="zurueck" data-tu="hoch">${Z("links")}Einstellungen</button>` : ""}<h1>${titel}</h1>${zusatz ? `<p class="stand">${zusatz}</p>` : ""}</header>${inhalt}`;
  // Die erste Gruppe heißt oft wie die Seite: Der Titel steht dann nur einmal da
  const objektUnterseite = (o, seite) => { const [titel, inhalt] = UNTERSEITEN[seite]; return `<div class="objekt">${unterseite(titel, inhalt(o).replace(`<h2>${titel}</h2>`, ""), t(`${o.adresse}, ${o.ort}`))}</div>`; };
  // ---------- Seiten der Einstellungen, die es am PC und am iPhone gibt ----------
  const QUELLEN = [["Edikte und Gutachten", "Ediktsdatei der Justiz, edikte.justiz.gv.at"], ["Adressen", "© Österreichisches Adressregister, Stichtagsdaten vom 01.10.2026"], ["Karte", window.KARTE.quelle], ["Durchschnittspreise", window.PREISE.quelle], ["Recht", "RIS, ris.bka.gv.at: EO, MRG, WEG und Grundverkehrsgesetze der Länder, Stand 24.12.2026. Eigene Zusammenfassung, keine Rechtsberatung."], ...(P.quellen || []), ["Stylesheet", "Einzelne Werte aus dem Apple Design Skill, MIT-Lizenz, Copyright (c) 2026 Peilin Wu. Der ganze Hinweis steht in programm/stil.css."]];
  const quellen = () => `<dl class="zellen">${QUELLEN.map(([n, q]) => `<div class="fakt"><dt>${n}</dt><dd><p>${t(q)}</p></dd></div>`).join("")}</dl>`;
  const meldungen = () => { const l = S.D.abruf.meldungen; return l.length ? `<ul class="zellen">${l.map(m => `<li class="wortlaut">${t(m)}</li>`).join("")}</ul>` : meldung("haken", "Keine Meldungen", "Der letzte Abruf lief ohne Auffälligkeit."); };
  const daten = () => { const a = S.D.abruf, tag = H.tage(a.am); return gruppe("Daten", `<dl class="zellen">${paar("Letzter Abruf", `${tag === 0 ? "heute" : tag === -1 ? "gestern" : H.datumJahr(a.am.slice(0, 10))}, ${H.zeit(a.am)}`)}${paar("Edikte", H.zahl(a.edikte), `${mehrzahl(a.termine, "offener Termin", "offene Termine")}, ${mehrzahl(a.zuschlaege, "Zuschlag", "Zuschläge")}`)}${paar("Gutachten gelesen", `${a.gelesen} von ${a.treffer}`, "bei deinen Treffern")}</dl><ul class="zellen wege">${weiter("einstellungen/meldungen", "Meldungen vom Abruf", a.meldungen.length || "keine")}</ul>`); };
  const statusWahl = (o, klasse = "") => `<div class="status-wahl ${klasse}" role="group" aria-label="Status">${H.status.map(([id, name]) =>
    `<button type="button" data-tu="status" data-wert="${id}" aria-pressed="${o.status === id}">${Z(id)}<span>${name}</span></button>`).join("")}</div>`;

  // ---------- Archiv ----------
  function archiv() {
    const a = S.D.archiv, voll = a.gruppen.filter(g => g.quote != null), rest = a.gruppen.filter(g => g.quote == null), groesste = rest[0], pz = q => H.prozent(q), name = g => `${t(g.art)}, ${t(g.land)}`;
    const kopf = `<header class="gross-titel"><h1>Archiv</h1><p class="stand">Zuschläge aus der Ediktsdatei. Die Quote ist der Zuschlag geteilt durch den Schätzwert.</p></header>`;
    if (!a.faelle.length) return kopf + meldung("archiv", "Noch keine Zuschläge", "Die Ediktsdatei zeigt einen Zuschlag nur etwa 30 Tage lang. Ein Abruf jede Woche sammelt sie.");
    const quoten = voll.length ? voll.map(g => `<section class="ar-stand zellen"><p class="ar-zahl"><b>${pz(g.quote)}</b></p><h2>${name(g)}</h2><p>Durchschnitt aus ${mehrzahl(g.zahl, "Fall", "Fällen")}, von ${pz(g.von)} bis ${pz(g.bis)}.</p></section>`).join("")
      : `<section class="ar-stand zellen"><p class="ar-zahl"><b>${groesste.zahl}</b> von ${a.noetig} Fällen</p><div class="ar-leiste" aria-hidden="true">${Array.from({ length: a.noetig }, (_, i) => `<i${i < groesste.zahl ? ' class="da"' : ""}></i>`).join("")}</div><h2>Noch keine Quote</h2><p>Am meisten Fälle hat ${name(groesste)}. Eine Quote steht hier erst ab ${a.noetig} Fällen je Region und Objektart, vorher wäre sie Zufall.</p></section>`;
    const weitere = voll.length ? rest : rest.slice(1), alle = S.offen.has("faelle") || a.faelle.length <= 12;
    return `${kopf}${quoten}
      ${weitere.length ? gruppe("Noch zu wenige Fälle", `<dl class="zellen">${weitere.map(g => paar(name(g), `${g.zahl} von ${a.noetig}`)).join("")}</dl>`) : ""}
      <section class="gruppe"><h2>Gesammelte Zuschläge<span class="zahl">${a.faelle.length}</span></h2>${(alle ? a.faelle : a.faelle.slice(0, 10)).map(fall).join("")}${alle ? "" : `<button type="button" class="mehr" data-tu="alles" data-wert="faelle">Alle ${a.faelle.length} zeigen${Z("ab")}</button>`}
      ${a.ohne ? `<p class="beispiel">${mehrzahl(a.ohne, "weiterer Zuschlag", "weitere Zuschläge")} ohne eigenen Schätzwert, daher nicht dabei.</p>` : ""}</section>`;
  }
  function fall(f) {
    const pos = w => (w - f.geringstes) / (f.schaetzwert - f.geringstes), lage = w => (w < f.geringstes ? "darunter" : w > f.schaetzwert ? "darueber" : "drin"), klemm = x => Math.max(0, Math.min(1, x)), fest = f.schaetzwert * RECHT.UEBERBOTSFEST, ganz = f.schaetzwert > f.geringstes;
    const b = { art: "archiv", ganz, fest: { wert: fest, pos: klemm(pos(fest)), lage: lage(fest) }, links: { wert: f.geringstes, text: "geringstes Gebot" }, rechts: { wert: f.schaetzwert, text: "Schätzwert" }, meistbot: { wert: f.meistbot, pos: klemm(pos(f.meistbot)), lage: lage(f.meistbot) } };
    return `<div class="fall zellen"><span class="fl-kopf"><strong>${t(f.ort)}</strong><span>${t(f.art)}, ${H.datumJahr(f.datum)}</span><b>${H.prozent(f.quote)}</b></span>${preisband(b)}</div>`;
  }

  // ---------- PC: Seitenleiste und Mitte ----------
  const mitTreffern = () => ["heute", "treffer", "fristen"].includes(S.jetzt.basis);
  function seitenleiste() {
    const punkt = (id, n, zahl) => `<a href="#" data-geh="${id}"${S.jetzt.basis === id ? ' aria-current="page"' : ""}>${Z(id === "einstellungen" ? "zahnrad" : id, "", tagZeichen())}<span>${n}</span>${zahl === undefined ? "" : `<span class="zahl">${zahl}</span>`}</a>`;
    return `<p class="sl-tag">${H.datumLang(S.D.heute).split(", ").map(x => `<span>${x}</span>`).join("")}</p>
      <div class="sl-teil">${[...BEREICHE, ...(P.bereiche?.() || [])].map(([id, n, zahl]) => punkt(id, n, zahl)).join("")}</div>
      ${S.D.profile.length ? `<h2>Suchprofile</h2><div class="sl-teil" role="group" aria-label="Suchprofil">${profile().map(([id, n]) => `<button type="button" data-tu="profil" data-wert="${t(id ?? "")}" aria-pressed="${mitTreffern() && S.profil === id}"><span>${t(n)}</span><span class="zahl">${profilZahl(id)}</span></button>`).join("")}</div>` : ""}
      <div class="sl-teil unten"><div class="sl-speichern" id="speichern"></div>${punkt("einstellungen", "Einstellungen")}<button type="button" data-tu="sperren">${Z("schloss")}<span>Sperren</span></button></div><p class="sl-stand">${t(datenStand()).replace(`${NB}· `, "<br>")}</p>`;
  }
  function objektLeiste(o) {
    const r = reihenfolge(), i = r.indexOf(o);
    return `<div class="ob-leiste"><span class="blaettern"><button type="button" data-tu="blaettern" data-wert="-1" aria-label="Voriger Treffer" title="Voriger Treffer"${i <= 0 ? " disabled" : ""}>${Z("auf")}</button><button type="button" data-tu="blaettern" data-wert="1" aria-label="Nächster Treffer" title="Nächster Treffer"${i < 0 || i >= r.length - 1 ? " disabled" : ""}>${Z("ab")}</button></span>
      <span class="ob-zahl">${i < 0 ? "" : `${i + 1} von ${r.length}`}</span>${statusWahl(o)}</div>`;
  }
  const kartenfeld = () => `<div class="karte-gross" data-karte></div>`;
  function vergleich() {
    const kopfzeile = `<div class="vg-kopf" aria-hidden="true"><span></span><span>Adresse</span><span>Stichtag</span><span class="vg-b"><i>geringstes Gebot</i><i class="vg-fest"><b class="bd-strich"></b>überbotsfest</i><i>Schätzwert</i></span><span class="r">Mein Höchstgebot</span><span>Status</span></div>`;
    const zeile = o => { const s = stichtag(o), b = H.band(o), w = x => (x == null ? "" : H.euro(x)); return `<li><a class="vg-zeile" href="#" data-obj="${o.id}">${vorschaubild(o)}<span class="tr-kopf"><strong>${t(o.adresse)}</strong><span>${t(plzOrt(o))}</span>${mietmarke(o)}</span>
        <span class="vg-tag">${s.vor}${H.termin(s.datum)}<small>${H.abstand(s.datum)}</small></span><span class="vg-b">${bandBild(b)}<small>${w(b.links.wert)}</small><small>${w(b.rechts.wert)}</small></span><span class="tr-betrag">${betrag(o)}</span>${statusMarke(o)}</a></li>`; };
    const g = gruppen();
    return `${kartenfeld()}<div class="vergleich"><div class="vg-wahl">${sichtWahl()}</div>${g.length ? kopfzeile + g.map(g => `<section><h2 class="stufe">${g.stufe ? Z(g.stufe, "st-" + g.stufe) : ""}${g.titel}<span class="zahl">${g.objekte.length}</span></h2><ul>${g.objekte.map(zeile).join("")}</ul></section>`).join("") + LEGENDE : leer()}</div>`;
  }
  function mitte() {
    const f = wichtigeFristen();
    return `${kartenfeld()}<div class="mitte-unten" data-rollt="mitte"><div>${hinweise()}${einrichten()}${neues()}</div>
      <section class="gruppe"><h2>Nächste Fristen</h2>${f.length ? fristListe(f.slice(0, 12)) + alleFristenLink() : meldung("haken", "Keine Frist offen", "Zu keinem Treffer steht ein Termin an.")}</section></div>`;
  }
  const listenkopf = () => `<header class="sp-kopf"><h1>${S.profil ? t(S.D.profil[S.profil]?.name) : "Alle Treffer"}</h1>${sichtWahl()}${LEGENDE}</header>`;

  window.ANSICHTEN = {
    BEREICHE, TITEL, sichtWahl, ertragWert, ertragSatz, UNTERSEITEN, KLAPPE, rund, gruppen, nahe, reihenfolge, gezeigteFristen, mitTreffern, trefferListe, profilWahl, kartenwahl, monate, bilderVon, bildname, schritte, statusWahl, objektblatt, objektUnterseite, unterseite,
    objektLeiste, seitenleiste, vergleich, mitte, listenkopf, koordinaten, frage, tagZeichen, datenStand, quellen, meldungen, daten, bereich: { heute, treffer, fristen, archiv },
  };
})();
