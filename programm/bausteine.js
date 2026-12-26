// Bausteine: Zustand der App, Text, Lagebild, Preisband und Zeilen. Hier entsteht nur HTML, gespeichert wird nichts.
(function () {
  "use strict";
  const K = window.KARTE, H = window.HILFE, Z = window.ZEICHEN, NB = "\u00a0";

  // Alles, was die App gerade weiß. Es lebt nur im Arbeitsspeicher und ist nach dem Sperren weg.
  const S = {
    D: null, nach: new Map(), neu: new Set(), einst: null, notizen: null, bilder: new Map(),
    profil: null, sicht: "termine", alsKarte: false, nurVorgemerkt: false, offen: new Set(), gewaehlt: null,
    jetzt: { basis: "heute", objekt: null, seite: null },
  };

  const t = s => H.zusammen(H.text(s));
  const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
  const BREIT = matchMedia("(min-width: 1100px)"), RUHIG = matchMedia("(prefers-reduced-motion: reduce)");
  const versteckt = s => `<span class="nur-vorlesen">${s}</span>`;
  const mehrzahl = (n, eins, viele) => `${H.zahl(n)}${NB}${n === 1 ? eins : viele}`;

  // ---------- Angaben zum Objekt ----------
  const objekt = id => S.nach.get(id) || null;
  const plzOrt = o => `${o.plz} ${o.ort}`.trim();
  const adresseVoll = o => `${o.adresse}, ${plzOrt(o)}`;
  const artSymbol = o => (o.art === "wohnung" ? "wohnung" : o.art === "grund" || o.art === "land" ? "grund" : "haus");
  const statusName = id => (H.status.find(s => s[0] === id) || [])[1];
  const istChance = o => !!(o.ueberbot || o.anbot);
  const stichtag = o => { const s = H.stichtag(o); return { ...s, vor: s.art === "Versteigerung" ? "" : s.art + " " }; };
  const statusMarke = o => `<span class="status-marke" data-status-von="${o.id}">${o.status ? Z(o.status) + statusName(o.status) : S.neu.has(o.id) ? "Neu" : ""}</span>`;
  // Vermietet: Zeichen und Wort, die Farbe kommt nur dazu
  const mietmarke = o => (o.mietlage ? `<span class="mietmarke ${o.mietlage.art}">${Z(o.mietlage.zeichen)}<span>${t(o.mietlage.text)}</span></span>` : "");
  const betrag = o => (o.preis.hoechstgebot == null ? (o.anteil ? "keines" : "offen") : H.euro(o.preis.hoechstgebot));

  // ---------- Lage: echte Grenzen, hervorgehoben ist der Bezirk ----------
  const leinwand = document.createElement("canvas").getContext("2d");
  const formen = new Map(); // Umriss und Kasten je Bezirk, einmal berechnet
  const zahlen = d => d.match(/-?\d+(\.\d+)?/g).map(Number);
  const form = b => {
    if (!formen.has(b)) { const z = zahlen(b.d), x = z.filter((_, i) => i % 2 === 0), y = z.filter((_, i) => i % 2), l = Math.min(...x), o = Math.min(...y); formen.set(b, { pfad: new Path2D(b.d), x: l, y: o, b: Math.max(...x) - l, h: Math.max(...y) - o }); }
    return formen.get(b);
  };
  const inWien = o => !!o.lage?.wien;
  const punkt = o => (inWien(o) ? K.punktWien : K.punkt)(o.lage.lat, o.lage.lon);
  const bezirkVon = o => {
    if (!o.lage) return null;
    if (inWien(o)) return K.wien.bezirke.find(b => b.nr === o.lage.wien) || null;
    const p = punkt(o); return K.bezirke.find(b => b.nr === o.lage.bezirk) || K.bezirke.find(b => leinwand.isPointInPath(form(b).pfad, p.x, p.y)) || null;
  };
  const kurzname = b => (b.name.includes(",") ? b.name.split(",")[1] : b.name.replace("(Stadt)", "").replace("(", " (")).trim();
  const ortsname = o => (inWien(o) ? `Wien ${o.lage.wien}., ${kurzname(bezirkVon(o))}` : o.ort || o.lage?.gemeinde || "");
  // Linien wachsen beim Vergrößern nicht mit. Als Angabe am Umriss, denn eine Regel im Stylesheet erreicht die Kopien (<use>) nicht.
  const FEIN = `vector-effect="non-scaling-stroke"`;
  document.getElementById("vorrat").innerHTML = `<svg width="0" height="0" aria-hidden="true"><defs>
    ${K.bezirke.map(b => `<path id="b-${b.nr}" ${FEIN} d="${b.d}"/>`).join("")}${K.wien.bezirke.map(b => `<path id="w-${b.nr}" ${FEIN} d="${b.d}"/>`).join("")}
    ${K.laender.map(l => `<path id="l-${l.nr}" ${FEIN} d="${l.d}"/>`).join("")}</defs></svg>`;
  const treffen = (a, b) => a.x < b.x + b.b && a.x + a.b > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // Nur die Bezirke, die im Ausschnitt liegen
  const umrisse = (o, kasten) => {
    const [alle, kuerzel] = inWien(o) ? [K.wien.bezirke, "w"] : [K.bezirke, "b"];
    return `<g class="k-flaechen">${alle.filter(b => treffen(form(b), kasten)).map(b => `<use href="#${kuerzel}-${b.nr}"/>`).join("")}</g>` +
      (inWien(o) ? "" : `<g class="k-raender">${K.laender.filter(l => treffen(form(l), kasten)).map(l => `<use href="#l-${l.nr}"/>`).join("")}</g>`);
  };
  // Klein, als Ersatz für ein Foto in Listen
  function lagebild(o) {
    const hier = bezirkVon(o); if (!hier) return `<span class="ohne-lage">${Z(artSymbol(o))}</span>`;
    const f = form(hier), p = punkt(o), s = Math.max(f.b, f.h) / 0.6, x = f.x + f.b / 2 - s / 2, y = f.y + f.h / 2 - s / 2;
    return `<svg class="lagebild" viewBox="${x} ${y} ${s} ${s}" aria-hidden="true">${umrisse(o, { x, y, b: s, h: s })}<path class="k-hier" d="${hier.d}"/></svg><span class="lagepunkt" style="left:${((p.x - x) / s) * 100}%;top:${((p.y - y) / s) * 100}%"></span>`;
  }
  const lagefeld = o => (bezirkVon(o) ? `<span class="bild lagefeld" data-lage="${o.id}" role="img" aria-label="Karte: ${t(ortsname(o))}"></span>` : `<span class="bild lagefeld"><span class="ohne-lage">${Z(artSymbol(o))}</span></span>`);
  // Groß: Der Bezirk füllt rund 60 %, die Nachbarn tragen ihre echten Namen.
  function lagePlan(o, B, HO, r, schrift) {
    const alle = inWien(o) ? K.wien.bezirke : K.bezirke, hier = bezirkVon(o), f = form(hier), p = punkt(o);
    const m = Math.min((HO * 0.62) / f.h, (B * 0.62) / f.b), ox = B / 2 - (f.x + f.b / 2) * m, oy = HO / 2 - (f.y + f.h / 2) * m, px = ox + p.x * m, py = oy + p.y * m;
    const titel = inWien(o) ? kurzname(hier) : o.ort || o.lage.gemeinde || "";
    const halb = 9 * r; // die Namen wachsen mit der Textgröße
    leinwand.font = `600 ${15 * r}px ${schrift}`;
    const tb = leinwand.measureText(titel).width + 8, unten = py + 44 * r < HO, lx = Math.max(tb / 2 + 2, Math.min(B - tb / 2 - 2, px)), belegt = [{ x: px - 14 * r, y: py - 14 * r, b: 28 * r, h: 28 * r }, { x: lx - tb / 2, y: unten ? py + 11 * r : py - 34 * r, b: tb, h: 24 * r }];
    leinwand.font = `400 ${12 * r}px ${schrift}`;
    const schritt = Math.max(13, B / 40), raster = [];
    for (let y = schritt / 2; y < HO; y += schritt) for (let x = schritt / 2; x < B; x += schritt) raster.push([x, y]);
    const namen = alle.flatMap(b => {
      const g = form(b);
      if (ox + (g.x + g.b) * m < 0 || ox + g.x * m > B || oy + (g.y + g.h) * m < 0 || oy + g.y * m > HO || kurzname(b) === titel) return [];
      const drin = [], draussen = [];
      raster.forEach(r => (leinwand.isPointInPath(g.pfad, (r[0] - ox) / m, (r[1] - oy) / m) ? drin : draussen).push(r));
      const w = leinwand.measureText(kurzname(b)).width + 6;
      const platz = drin.map(([x, y]) => ({ x, y, r: Math.min(x * 0.9, (B - x) * 0.9, y, HO - y, ...draussen.map(d => Math.hypot((d[0] - x) * 0.6, d[1] - y))) })).sort((a, c) => c.r - a.r)
        .find(q => { const k = { x: q.x - w / 2, y: q.y - halb, b: w, h: 2 * halb }; return q.r > halb && k.x > 6 && k.x + w < B - 6 && !belegt.some(z => treffen(k, z)); });
      if (!platz) return [];
      belegt.push({ x: platz.x - w / 2, y: platz.y - halb, b: w, h: 2 * halb });
      return [{ text: kurzname(b), x: platz.x, y: platz.y + 4 * r, hier: b === hier }];
    });
    return { m, ox, oy, px, py, titel, lx, unten, hier, namen };
  }
  function zeichneLage(el) {
    const o = objekt(el.dataset.lage), B = el.clientWidth, HO = el.clientHeight; if (!o || !B || !HO) return;
    const { m, ox, oy, px, py, titel, lx, unten, hier, namen } = lagePlan(o, B, HO, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, getComputedStyle(document.body).fontFamily);
    el.innerHTML = `<svg width="${B}" height="${HO}" aria-hidden="true"><g transform="translate(${ox} ${oy}) scale(${m})">${umrisse(o, { x: -ox / m, y: -oy / m, b: B / m, h: HO / m })}<path class="k-hier" d="${hier.d}"/></g>${namen.map(n => `<text class="k-name${n.hier ? " hier" : ""}" x="${n.x.toFixed(1)}" y="${n.y.toFixed(1)}">${t(n.text)}</text>`).join("")}</svg>
      <span class="lagepunkt" style="left:${px}px;top:${py}px"></span><b class="lageschild${unten ? "" : " oben"}" style="left:${lx}px;top:${py}px" aria-hidden="true">${t(titel)}</b>`;
  }
  const beobachte = (el, zeichne) => { zeichne(el); let b = el.clientWidth, h = el.clientHeight; new ResizeObserver(() => { if (el.isConnected && (el.clientWidth !== b || el.clientHeight !== h)) { b = el.clientWidth; h = el.clientHeight; zeichne(el); } }).observe(el); };
  const zeichneLagen = w => $$("[data-lage]", w).forEach(e => beobachte(e, zeichneLage));

  const jpeg = b64 => `data:image/jpeg;base64,${b64}`;
  const vorschaubild = o => `<span class="bild">${o.klein ? `<img src="${jpeg(o.klein)}" alt="" decoding="async">` : lagebild(o)}</span>`;

  // ---------- Preisband ----------
  // Punkt = mein Höchstgebot, Strich mit Lücke = überbotsfest, Raute = Zuschlag, hohle Raute = Überbot ab. Punkte neben der Skala: Der Wert liegt außerhalb.
  const PUNKTE = "<i></i><i></i><i></i>";
  const bandWerte = H.bandWerte;
  const gross = s => s.charAt(0).toUpperCase() + s.slice(1);
  function bandSatz(b) {
    const s = [], dazu = (text, w) => w != null && s.push(`${text} ${H.euro(w)}`);
    dazu(gross(b.links.text), b.links.wert); dazu(b.rechts.text, b.rechts.wert); dazu("überbotsfest ab", b.fest?.wert); dazu("Zuschlag um", b.meistbot?.wert); dazu("Überbot ab", b.ueberbot?.wert);
    if (b.mein?.wert != null) s.push(`mein Höchstgebot ${H.euro(b.mein.wert)}${b.mein.lage === "darueber" ? `, das liegt über dem Wert „${b.rechts.text}“` : ""}`);
    return (b.ganz === false ? "Ohne Skala, weil ein Wert fehlt. " : "") + s.join(", ") + "." + (b.satz ? " " + b.satz : "");
  }
  function bandBild(b) {
    if (b.ganz === false) return `<span class="band ohne" role="img" aria-label="${t(bandSatz(b))}"><span class="bd-skala"></span></span>`;
    const w = bandWerte(b), pz = x => (x * 100).toFixed(2) + "%", teile = [];
    const teil = (von, bis, art, vonRand, bisRand) => {
      const anteil = Math.max(0, Math.min(1, (w.voll - von) / (bis - von || 1)));
      teile.push(`<i class="bd-teil bd-${art}${vonRand ? " anfang" : ""}${bisRand ? " ende" : ""}" style="--von:${pz(von)};--bis:${pz(1 - bis)};--voll:${pz(anteil)}"></i>`);
    };
    if (w.f === null) teil(0, 1, w.schwelleLinks ? "ziel" : "spur", true, true);
    else { if (w.f > 0) teil(0, w.f, "spur", true, false); teil(w.f, 1, "ziel", false, true); teile.push(`<i class="bd-strich${w.f === 0 ? " am-rand" : ""}" style="left:${pz(w.f)}"></i>`); }
    if (b.meistbot) teile.push(`<i class="bd-raute" style="left:${pz(b.meistbot.pos)}"></i>`);
    if (b.ueberbot) teile.push(`<i class="bd-raute hohl" style="left:${pz(b.ueberbot.pos)}"></i>`);
    if (w.punkt !== null) teile.push(`<i class="bd-punkt" style="left:${pz(w.punkt)}"></i>`);
    const links = w.links ? `<span class="bd-aussen links"><b class="bd-punkt"></b>${PUNKTE}${w.schwelleLinks ? '<b class="bd-strich"></b>' : ""}</span>` : "";
    const rechts = w.rechts ? `<span class="bd-aussen rechts">${PUNKTE}<b class="bd-punkt"></b></span>` : "";
    return `<span class="band" role="img" aria-label="${t(bandSatz(b))}">${links}<span class="bd-skala">${teile.join("")}</span>${rechts}</span>`;
  }
  // Große Fassung: gleiche Zeichen, dazu Beschriftung über und unter der Skala
  function preisband(b) {
    if (b.ganz === false) { // Fehlt ein Ende der Skala, stehen die bekannten Werte als Zeilen da
      const z = [[gross(b.links.text), b.links.wert], [b.rechts.text, b.rechts.wert], ["Überbotsfest ab", b.fest?.wert], ["Zuschlag um", b.meistbot?.wert], ["Überbot ab", b.ueberbot?.wert]];
      return `<dl class="ohne-skala">${z.filter(([n, w], i) => i < 2 || w != null).filter(([, w], i) => w != null || !(b.meistbot && i < 2)).map(([n, w]) => `<div><dt>${n}</dt><dd>${w == null ? "nicht gefunden" : H.euro(w)}</dd></div>`).join("")}</dl>`;
    }
    const w = bandWerte(b), marken = [];
    const marke = (x, text, wert) => marken.push(`<span class="pb-marke${x === null ? " aussen" : x < 0.02 ? " am-rand" : ""}"${x === null ? "" : ` style="--x:${(x * 100).toFixed(2)}%"`}>${text}<b>${H.euro(wert)}</b></span>`);
    if (b.meistbot) marke(b.meistbot.pos, "Zuschlag um", b.meistbot.wert);
    if (b.ueberbot) marke(b.ueberbot.pos, "Überbot ab", b.ueberbot.wert);
    if (w.schwelle && !b.meistbot) marke(w.f, "überbotsfest ab", w.schwelle.wert);
    const auch = w.schwelle && w.f !== null && b.meistbot ? `<span class="pb-auch" style="--x:${(w.f * 100).toFixed(2)}%"><b>${H.euro(w.schwelle.wert)}</b>überbotsfest</span>` : ""; // oben ist mit Zuschlag kein Platz
    return `<div class="preisband${w.links ? " mit-links" : ""}${w.rechts ? " mit-rechts" : ""}">
      <div class="pb-oben" aria-hidden="true">${marken.join("")}</div>${bandBild(b)}
      <div class="pb-unten" aria-hidden="true"><span><b>${H.euro(b.links.wert)}</b>${b.links.text}</span>${auch}<span><b>${H.euro(b.rechts.wert)}</b>${b.rechts.text}</span></div></div>`;
  }
  // Zeichenerklärung: steht über der Liste, weil das Band dort keine Beschriftung trägt
  const LEGENDE = `<p class="legende" aria-hidden="true"><span><b class="bd-punkt"></b>mein Höchstgebot</span><span><b class="bd-strich"></b>überbotsfest</span><span><b class="bd-fern">${PUNKTE}</b>außerhalb</span></p>`;
  const zuschlagZeile = o => (o.ueberbot ? `<span class="tr-marken" aria-hidden="true"><span><b class="bd-raute"></b>Zuschlag ${H.euro(o.ueberbot.meistbot)}</span><span><b class="bd-raute hohl"></b>Überbot ab ${H.euro(o.ueberbot.ab)}</span></span>` : "");
  const bedingung = H.bedingung;

  // ---------- Zeilen ----------
  const gruende = o => `<span class="tr-grund">${Z("plus")}${versteckt("Dafür: ")}<span>${t(o.dafuer)}</span></span><span class="tr-grund">${Z("minus")}${versteckt("Dagegen: ")}<span>${t(o.dagegen)}</span></span>`;
  function trefferZeile(o) {
    const s = stichtag(o), b = bedingung(o);
    return `<li class="tr-platz"><a class="treffer" href="#" data-obj="${o.id}">${vorschaubild(o)}
      <span class="tr-kopf"><strong>${t(o.adresse)}</strong><span>${t(plzOrt(o))}${o.weit && o.km ? ` · ${H.zahl(o.km)}${NB}km von ${t(o.nahe)}` : ""}</span></span>
      <span class="tr-tag"><span class="tr-datum">${s.vor}${H.termin(s.datum)}</span>${statusMarke(o)}</span>${mietmarke(o)}
      <span class="tr-band">${bandBild(H.band(o))}<span class="tr-betrag">${versteckt("Mein Höchstgebot ")}${betrag(o)}</span></span>${zuschlagZeile(o)}${b ? `<span class="tr-bedingung">${t(b)}</span>` : ""}
      <span class="tr-gruende">${gruende(o)}</span></a></li>`;
  }
  function fristZeile(f, i, alle) {
    const o = objekt(f.id), gleicherTag = i > 0 && alle[i - 1].datum === f.datum, [tag, datum] = H.datum(f.datum).split(NB);
    return `<li${gleicherTag ? ' class="gleicher-tag"' : ""}><a class="frist" href="#" data-obj="${f.id}">
      <span class="fr-tag">${gleicherTag ? versteckt(H.datum(f.datum)) : `<span>${tag}</span><b>${datum}</b>`}</span>
      <span class="fr-text"><strong>${t(f.art)}</strong><span>${t(o.adresse)}, ${t(o.ort)}</span><small>${t(f.text)}</small></span>
      <span class="fr-zeit"><b>${f.zeit ? H.zeit(f.datum + "T" + f.zeit) : ""}</b><small>Termin ${f.nr}</small></span></a></li>`;
  }
  const fristListe = liste => `<ul class="zellen fristen">${liste.map(fristZeile).join("")}</ul>`;

  const paar = (name, wert, zusatz = "", klasse = "") => `<div class="paar ${klasse}"><dt>${name}${zusatz ? `<small>${zusatz}</small>` : ""}</dt><dd>${wert}</dd></div>`;
  const gruppe = (titel, inhalt, klasse = "", unter = "") => `<section class="gruppe ${klasse}"><h2>${titel}</h2>${unter ? `<p class="unter">${unter}</p>` : ""}${inhalt}</section>`;
  const meldung = (symbol, titel, text, abhilfe = "", ziel = "") => `<div class="meldung">${Z(symbol)}<div><strong>${titel}</strong><p>${text}</p>${abhilfe ? `<p class="abhilfe">${abhilfe}</p>` : ""}${ziel}</div></div>`;
  const weiter = (ziel, name, wert = "", zusatz = "") => `<li><a class="weiter" href="#" data-geh="${ziel}"><span class="we-text">${name}${zusatz ? `<small>${zusatz}</small>` : ""}</span><span class="we-wert">${wert}</span>${Z("rechts")}</a></li>`;
  const hinaus = (adresse, text) => `<li><a class="hinaus" href="${t(adresse)}" target="_blank" rel="noopener noreferrer">${text}${Z("hinaus")}</a></li>`;
  const handlung = (tu, text, symbol = "", wert = "", klasse = "") => `<li><button type="button" class="hinaus ${klasse}" data-tu="${tu}" data-wert="${wert}"><span>${text}</span>${symbol ? Z(symbol) : ""}</button></li>`;
  const segmente = (name, tu, liste, gewaehlt) => `<div class="segmente" role="group" aria-label="${name}">${liste.map(([id, n, zahl]) => `<button type="button" data-tu="${tu}" data-wert="${id}" aria-pressed="${id === gewaehlt}">${n}${zahl == null ? "" : `<span class="zahl">${zahl}</span>`}</button>`).join("")}</div>`;

  window.BAU = {
    S, NB, t, $, $$, BREIT, RUHIG, versteckt, mehrzahl, objekt, plzOrt, adresseVoll, artSymbol, statusName, istChance, stichtag, statusMarke, betrag,
    leinwand, form, zahlen, inWien, punkt, bezirkVon, kurzname, ortsname, treffen, lagebild, lagePlan, lagefeld, beobachte, zeichneLagen, jpeg, vorschaubild,
    bandWerte, bandBild, preisband, LEGENDE, zuschlagZeile, bedingung, gruende, trefferZeile, mietmarke, fristZeile, fristListe, paar, gruppe, meldung, weiter, hinaus, handlung, segmente,
  };
})();
