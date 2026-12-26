// Macht aus Edikten, gelesenen Gutachten, Einstellungen und Notizen das, was die App zeigt.
// Dieselbe Datei läuft im Browser und im Abruf (über Node). So urteilen beide immer gleich.
// Fehlt eine Angabe, heißt sie „nicht gefunden“ und schließt nie aus. Persönliche Werte stehen nur in den Einstellungen.
(function (wurzel) {
  "use strict";
  const node = typeof require !== "undefined" && typeof module !== "undefined";
  const hol = (name, datei) => wurzel[name] || (node ? require(datei) : null);
  const H = hol("HILFE", "./hilfe.js"), RECHNUNG = hol("RECHNUNG", "./rechnung.js"), RECHT = hol("RECHT", "./recht.js"), PREISE = hol("PREISE", "./preise.js"), ORTE = hol("ORTE", "./orte.js"), ERTRAG = hol("ERTRAGSWERT", "./ertragswert.js");
  const NB = "\u00a0", { euro, rund, flaeche, zahl, datumJahr, datum } = H;
  const eins = s => String(s ?? "").replace(/\s+/g, " ").trim();
  const klein = s => s.charAt(0).toLowerCase() + s.slice(1);
  const summe = (liste, f) => liste.reduce((s, x) => s + (f(x) || 0), 0);

  // Was noch niemand eingetragen hat, bleibt leer. Eigene Vorgaben stehen hier nie.
  function einstellungenVon(roh) {
    const r = roh || {}, f = r.finanz || {};
    return {
      ...r, finanz: { a: { ...f.a }, selbst: { ...f.selbst } }, mieten: { ...r.mieten }, ertrag: { ...r.ertrag }, kalender: r.kalender || "neutral", aussehen: r.aussehen || "auto",
      profile: (r.profile || []).map(p => ({ zweck: "selbst", objekte: [], freiflaeche: "egal", altbau: "egal", ...p, gebiet: { art: "liste", gemeinden: [], bezirke: [], wien: [], ...p.gebiet } })),
    };
  }

  // ---------- Fälle: alle Edikte zum selben Objekt ----------
  const stand = e => [e.erstmals || "", e.bekannt || e.geaendert || "9999", e.id].join("|");
  function faelle(edikte) {
    const m = new Map();
    for (const e of Object.values(edikte)) { const k = e.objekt || e.id; if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
    return [...m].map(([id, alle]) => {
      alle.sort((a, b) => (stand(a) < stand(b) ? -1 : 1));
      const sichtbar = alle.filter(e => !e.weg), jetzt = (sichtbar.length ? sichtbar : alle).at(-1);
      const e = Object.assign({}, ...alle, jetzt), mit = alle.filter(x => x.anhaenge).at(-1);
      if (mit) e.anhaenge = mit.anhaenge;
      return { id, nr: jetzt.nr ?? alle.find(x => x.nr)?.nr, alle, jetzt, e };
    });
  }
  // Was mit dem Fall gerade los ist
  function phase(f, heute) {
    const e = f.jetzt, ab = (s, t) => s && s.slice(0, 10) >= t;
    if (e.weg) return "weg";
    if (e.art === "Schriftliche Anbote") return ab(e.anbot_bis, heute) ? "anbot" : "vorbei";
    if (e.art === "Zuschlag mit Überbot" && e.bekannt) return H.plus(e.bekannt, e.ueberbot_tage || 14) >= heute ? "ueberbot" : "vorbei";
    if ((e.art === "Versteigerung" || e.art === "Verschiebung") && !e.verteilung && !e.meistbot) return ab(e.termin, heute) ? "offen" : "vorbei";
    return /entfall/i.test(e.art) ? "entfallen" : "vorbei";
  }

  // ---------- Art des Objekts: zuerst die Bezeichnung, dann die Kategorie, dann Beschreibung und Fläche ----------
  const ARTEN = { wohnung: "Wohnung", haus: "Haus", reihenhaus: "Reihenhaus", grund: "Grundstück", mehrhaus: "Mehrfamilienhaus", gewerbe: "Gewerbe", stellplatz: "Stellplatz", neben: "Nebenraum", rohdach: "Rohdachboden", land: "Landwirtschaft", unklar: "Objekt" };
  function objektart(e) {
    const t = (e.titel || "").toLowerCase(), k = (e.kategorien || []).join(" ").toLowerCase(), b = (e.beschreibung || "").slice(0, 700).toLowerCase(), groesse = e.flaeche || 0;
    const wohnung = /wohnung|\bwhg|maisonette|garconn|garçonn|apartment|appartement/, haus = /wohnhaus|einfamilien|zweifamilien|\bhaus\b|bungalow|villa|chalet|bauernhaus|landhaus|gebäude/, reihe = /reihenhaus|doppelhaus|doppelwohnhaus|haushälfte|doppelhaushälfte|reiheneckhaus/;
    const stell = /stellplatz|stellplätze|abstellpl|unterstellpl|garage|carport|parkplatz|\bkfz\b/, neben = /\blager|keller(?!geschoss)|magazin|einlagerung|abstellraum|archiv/, gewerbe = /büro|geschäft|\blokal|tankstelle|werkst|\bhalle|gewerbe|betrieb|autohaus|firmen|hotel|gasthaus|gasthof|pension\b|ordination|praxis/;
    if (reihe.test(t)) return "reihenhaus";
    if (stell.test(t) && !wohnung.test(t) && !haus.test(t)) return "stellplatz";
    if (/rohdach|dachboden/.test(t) && !wohnung.test(t)) return "rohdach";
    if (neben.test(t) && !wohnung.test(t) && !haus.test(t)) return "neben";
    if (gewerbe.test(t) && !wohnung.test(t) && !/wohnhaus|einfamilien/.test(t)) return "gewerbe";
    if (/kellergebäude|presshaus|weinkeller/.test(t)) return "neben";
    if (/grünland|freiland|\bwald|\backer|\bwiese|landwirtschaft|forstwirt/.test(t) && !/haus|bauland/.test(t)) return "land";
    if (/baugrund|baugrst|baugrdst|bauplatz|bauparzelle|unbebaut|baugrundst|wohnbaugrund/.test(t)) return "grund";
    if (/wohnung|maisonette|garconn|dachgeschoß|dachterrassen/.test(k)) {
      if (reihe.test(b) && groesse >= 70) return "reihenhaus";
      if (haus.test(t) && !wohnung.test(t) && !/top\b/.test(t)) return "haus";
      if (groesse && groesse < 20) return stell.test(b) ? "stellplatz" : "neben";
      return stell.test(b.slice(0, 120)) && !wohnung.test(b) && !groesse ? "stellplatz" : "wohnung";
    }
    if (/reihenhaus/.test(k)) return "reihenhaus";
    if (/hausanteil/.test(k) && /zinshaus|gründerzeit|miteigentumsanteile|wohnungseigentum in vorbereitung|mehrfamilien/.test(t + " " + b)) return "mehrhaus";
    if (/einfamilien|zweifamilien|hausanteil/.test(k)) return reihe.test(b.slice(0, 250)) ? "reihenhaus" : "haus";
    if (/unbebaut|bebaubar/.test(k)) return /\b(?:acker|wald|wiese|landwirtschaftlich)/.test(t) ? "land" : "grund";
    if (/mehrfamilien|miet|gemischt/.test(k)) return groesse && groesse <= 250 ? "haus" : "mehrhaus";
    if (/land- und forst/.test(k)) return /wohnhaus|einfamilien/.test(t + b) ? "haus" : "land";
    if (/gewerblich/.test(k)) return "gewerbe";
    if (wohnung.test(t) || /\btop\b/.test(t) && !haus.test(t)) return "wohnung";
    if (haus.test(t)) return "haus";
    if (/grundstück|parzelle|\bgst\b/.test(t)) return /wohnhaus|einfamilien/.test(b) ? "haus" : "grund";
    if (reihe.test(b) && !/einfamilien/.test(b)) return "reihenhaus";
    if (/unbebaut|bauplatz|baugrund/.test(b) && !/einfamilien|wohnhaus/.test(b)) return "grund";
    if (/wohnung(?:seigentum)?/.test(b.slice(0, 200)) && !/wohnhaus/.test(b.slice(0, 200))) return "wohnung";
    if (/wohnhaus|einfamilienhaus/.test(b)) return "haus";
    return "unklar";
  }

  // ---------- Pakete: mehrere Edikte, ein gemeinsames geringstes Gebot ----------
  const einzelwert = e => e.schaetzwert || e.ausrufpreis || null; // Ausrufpreis: tritt bei § 352a Abs. 4 EO an die Stelle des Schätzwerts
  function pakete(offene) {
    const m = new Map(), preis = f => (f.phase === "anbot" ? f.e.anbot_min : f.phase === "offen" ? f.e.geringstes : null);
    for (const f of offene) if (preis(f)) { const k = [f.phase, f.e.gericht_nr, f.e.az, f.e.termin || f.e.anbot_bis, preis(f)].join("|"); if (!m.has(k)) m.set(k, []); m.get(k).push(f); }
    for (const g of m.values()) if (g.length > 1 && g.some(f => einzelwert(f.e) && preis(f) / einzelwert(f.e) > 1.001)) g.forEach(f => { f.paket = g; });
  }

  // ---------- Ort ----------
  const nachPlz = new Map(), nachGkz = new Map();
  function setzeOrte(liste) { nachPlz.clear(); nachGkz.clear(); for (const o of liste) { nachGkz.set(o[0], o); for (const p of o[4]) { if (!nachPlz.has(p[0])) nachPlz.set(p[0], []); nachPlz.get(p[0]).push([o, p]); } } }
  setzeOrte(ORTE || []); // am iPhone kommt die Ortsliste mit dem Paket
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const ortsname = gkz => nachGkz.get(gkz)?.[1] || gkz;
  function lageVon(e) {
    let l = e.lage ? { ...e.lage } : null;
    if (!l) {
      const m = nachPlz.get(e.plz) || [], name = eins(e.ort).toLowerCase(), passend = m.find(([o]) => o[1].toLowerCase() === name) || (m.length === 1 ? m[0] : null);
      if (passend) l = { gkz: passend[0][0], lat: passend[1][1], lon: passend[1][2], genau: "ort" };
      else if (m.length) l = { gkz: null, moeglich: m.map(([o]) => o[0]), lat: m[0][1][1], lon: m[0][1][2], genau: "ort" };
      else return null;
    }
    if (l.gkz && l.gkz.startsWith("9")) {
      const m = /^1(\d\d)0$/.exec(e.plz || ""), nr = m ? Number(m[1]) : 0;
      l.wien = nr >= 1 && nr <= 23 ? nr : null;
      if (!l.wien) { let beste = 1e9; for (const p of nachGkz.get("90001")?.[4] || []) { const n = Number(p[0].slice(1, 3)), d = km(l.lat, l.lon, p[1], p[2]); if (n >= 1 && n <= 23 && d < beste) { beste = d; l.wien = n; } } }
      l.bezirk = l.wien ? `9${String(l.wien).padStart(2, "0")}` : "900";
    } else if (l.gkz) l.bezirk = l.gkz.slice(0, 3);
    l.gemeinde = l.gkz ? nachGkz.get(l.gkz)?.[1] : null;
    return l;
  }
  // „ja“, „nein“ oder „offen“; beim Umkreis auch die Entfernung in Kilometern
  function imGebiet(g, l) {
    if (g.art === "umkreis") {
      if (!g.orte?.length) return { ist: "kein Ort" };
      if (!l) return { ist: "offen" };
      const weg = g.orte.map(o => ({ o, d: km(o.lat, o.lon, l.lat, l.lon) })).sort((a, b) => (a.d - a.o.km) - (b.d - b.o.km))[0];
      return { ist: weg.d <= weg.o.km ? "ja" : "weit", km: weg.d, ort: weg.o.name };
    }
    if (!l) return { ist: "offen" };
    // Eine Liste kann einen zweiten Teil haben, der sich im Suchprofil ein- und ausschalten lässt
    const drin = gkz => g.gemeinden?.includes(gkz) || g.bezirke?.includes(gkz.slice(0, 3)) || (g.mehr?.an && g.mehr.gemeinden?.includes(gkz));
    if (!l.gkz) return { ist: l.moeglich.some(drin) ? "offen" : "nein" };
    if (l.wien && g.wien?.length && !g.gemeinden?.includes(l.gkz)) return { ist: g.wien.includes(l.wien) ? "ja" : "nein" };
    return { ist: drin(l.gkz) ? "ja" : "nein" };
  }

  // ---------- Fundstellen und Flächen ----------
  const quelle = f => (!f ? "" : f.s ? `Gutachten${f.d ? ` ${f.d}` : ""} S.${NB}${f.s}` : "Edikt");
  const WOHN = ["Wohnnutzfläche", "Nutzfläche", "Wohnfläche"];
  function flaechenVon(e, akte, art) {
    // Im Wohnungseigentum gehört der Grund allen gemeinsam, auch beim Reihenhaus. Dann zählt er nicht als eigener.
    const aus = [], g = akte?.flaechen || [], geteilt = art === "wohnung" || /wohnungseigentum/i.test((e.kategorien || []).join()) ? "ganze Liegenschaft" : undefined;
    if (e.flaeche) aus.push({ art: "Objektgröße laut Edikt", wert: e.flaeche, quelle: "Edikt", stand: "gefunden" });
    for (const x of g) if (WOHN.includes(x.art)) aus.push({ art: x.art, wert: x.w, quelle: quelle(x), stand: x.st, zusatz: x.zusatz, zitat: x.z });
    if (e.grund) aus.push({ art: "Grundstücksfläche", wert: e.grund, quelle: "Edikt", stand: "gefunden", zusatz: geteilt });
    for (const x of g) if (x.art === "Grundstücksfläche" && Math.abs((e.grund || 0) - x.w) > 1) aus.push({ art: x.art, wert: x.w, quelle: quelle(x), stand: x.st, zusatz: x.zusatz || geteilt, zitat: x.z });
    const wohn = aus.filter(x => x.art !== "Grundstücksfläche"), grund = aus.filter(x => x.art === "Grundstücksfläche");
    const groesse = grund.length ? grund[0].wert : null;
    return { alle: aus, wohn, grund: geteilt ? [] : grund, wfl: wohn.length ? Math.min(...wohn.map(x => x.wert)) : null, gfl: geteilt ? null : groesse, geteilt: geteilt && art !== "wohnung" ? groesse : null };
  }

  // ---------- Preis: geringstes Gebot, Schätzwert, „überbotsfest“ ----------
  const glatt = x => x > 0.45 && x < 1.05 && Math.abs(x * 20 - Math.round(x * 20)) < 0.004;
  function preisVon(f, akte) {
    const teile = f.paket || [f], e = f.e, p = { geringstes: f.phase === "anbot" ? e.anbot_min : e.geringstes ?? null, basis: "Schätzwert", schaetzwert: null, ueberbotsfest: null };
    if (teile.every(t => einzelwert(t.e))) { p.schaetzwert = summe(teile, t => einzelwert(t.e)); p.basis = (teile.some(t => !t.e.schaetzwert) ? "Ausrufpreis" : "Schätzwert") + (f.paket ? " des Pakets" : ""); }
    else if (akte?.fakten?.verkehrswert) { const v = akte.fakten.verkehrswert; p.schaetzwert = v.w; p.basis = "Verkehrswert laut Gutachten"; p.basisQuelle = quelle(v); p.basisStand = v.st; }
    // § 195 EO rechnet Liegenschaft und Zubehör. Manche Gerichte nennen das Zubehör extra: Das verrät das geringste Gebot.
    const z = summe(teile, t => t.e.zubehoer);
    if (z && p.schaetzwert && e.geringstes) { p.zubehoer = z; p.zubehoerExtra = glatt(e.geringstes / (p.schaetzwert + z)) && !glatt(e.geringstes / p.schaetzwert); if (p.zubehoerExtra) p.schaetzwert += z; }
    if (p.schaetzwert) p.ueberbotsfest = p.schaetzwert * RECHT.UEBERBOTSFEST;
    if (f.phase === "ueberbot") { p.meistbot = e.meistbot; p.ueberbotAb = e.ueberbot_min || Math.ceil(e.meistbot * RECHT.UEBERBOT * 100) / 100; if (p.geringstes == null && p.schaetzwert) p.geringstes = p.schaetzwert / 2; }
    return p;
  }

  // ---------- Mietrecht und Miete ----------
  function mietrecht(fakten) {
    const { baubewilligung: b, baujahr: j, dachausbau: d } = fakten, neu = "voraussichtlich frei", alt = "voraussichtlich Richtwert";
    if (d && d.jahr >= 2002 && d.st === "gefunden") return { art: "frei", text: `${neu}: Dachausbau bewilligt ${datumJahr(String(d.w))} (§\u00a01 Abs. 4 MRG)`, f: d };
    if (b && b.jahr) {
      const w = String(b.w), nach = w.length > 4 ? w > "1945-05-08" : b.jahr > 1945 ? true : b.jahr < 1945 ? false : null;
      if (nach === true) return { art: "frei", text: `${neu}: Baubewilligung ${datumJahr(w)} (§\u00a01 Abs. 4 MRG)`, f: b, st: b.st };
      if (nach === false) return { art: "richtwert", text: `${alt}, bei Befristung minus 25${NB}%: Baubewilligung ${datumJahr(w)} (§\u00a016 MRG)`, f: b, st: b.st };
    }
    if (j && j.jahr) {
      if (j.jahr > 1948) return { art: "frei", text: `${neu}, aus dem Baujahr ${j.jahr} geschlossen (§\u00a01 Abs. 4 MRG)`, f: j };
      if (j.jahr < 1943) return { art: "richtwert", text: `${alt}, bei Befristung minus 25${NB}%: Baujahr ${j.jahr} (§\u00a016 MRG)`, f: j };
    }
    return { art: "offen", text: "ungeklärt: weder Baubewilligung noch Baujahr gefunden", f: null };
  }
  // ---------- Miete ----------
  // Hinterlegt sind Mieten in den Einstellungen. Was am PC oder am iPhone geändert wurde, steht bei den Notizen und geht vor.
  const mietenVon = (einst, notizen) => Object.fromEntries([einst?.mieten, notizen?.mieten].flatMap(m => Object.entries(m || {}).filter(([, w]) => w > 0)));
  const ortsmiete = (l, { mieten = {} }) => (l?.gkz && ((l.wien && mieten[`90001-${l.wien}`]) || mieten[l.gkz])) || null;
  // Vermietet: Kennzeichen für Liste, Objekt und Vergleich. Ohne Mietvertrag gibt es keines.
  function mietlageVon(n) {
    if (!n || !["befristet", "unbefristet", "vermietet"].includes(n.art)) return null;
    if (n.art === "vermietet") return { art: "offen", zeichen: "ungeklaert", text: "Vermietet, Dauer ungeklärt" };
    const sicher = n.st === "gefunden", bis = n.art === "befristet" && n.bis ? ` bis ${datumJahr(n.bis)}` : "";
    if (!sicher) return { art: "offen", zeichen: "ungeklaert", text: `Vielleicht ${n.art} vermietet${bis}` };
    return n.art === "befristet" ? { art: n.art, zeichen: "kalender", text: `Befristet vermietet${bis}` } : { art: n.art, zeichen: "stopp", text: "Unbefristet vermietet" };
  }
  // Unbefristet vermietet: Es bleibt bei der derzeitigen Miete, eine Marktmiete wäre falsch. Der Rohertrag im Gutachten geht vor, er ist sicher netto.
  function derzeitigeMiete(fakten, wfl) {
    const roh = fakten.bewertung?.teile?.find(x => x.k === "rohertrag"), mz = fakten.mietzins, monat = roh ? roh.w / 12 : typeof mz?.w === "number" ? mz.w : 0;
    return monat > 0 && wfl > 0 ? { wert: Math.round(monat / wfl * 100) / 100, text: "derzeitige Miete, unbefristet", quelle: quelle(roh || mz) } : null;
  }
  // Fürs Höchstgebot geht die Miete aus dem Gutachten vor, als Vorgabe fürs Ertragswertverfahren (markt) der eigene Wert für den Ort.
  function mieteVon(e, l, fakten, mr, einst, markt = false) {
    const g = fakten.miete, ort = ortsmiete(l, einst);
    const laut = g && g.st === "gefunden" ? { wert: g.w, text: "laut Gutachten", quelle: quelle(g) } : null, dein = ort > 0 ? { wert: Number(ort), text: `dein Wert für ${l.wien ? `Wien ${l.wien}` : l.gemeinde}` } : null, m = markt ? dein || laut : laut || dein;
    const grenze = mr.art === "richtwert" ? RECHT.hoechstmiete(e.land) : null;
    return m && grenze > 0 && m.wert > grenze ? { wert: grenze, text: `Richtwert ${RECHT.LAND[e.land]} minus 25${NB}%`, gedeckelt: true } : m;
  }

  // ---------- Höchstgebot ----------
  // Am PC gerechnet (rechnung.js). Am iPhone steht nur das fertige Ergebnis im Paket, ohne Rechnung und ohne Finanzwerte.
  function fertig(f, andereMiete) {
    const { wert = null, fehlt } = f || { fehlt: { kurz: "Nicht im Paket", satz: "Für dieses Objekt steht kein Höchstgebot im Paket. Das nächste vom PC bringt es mit." } };
    return { hoechstgebot: wert, fehlt, rechnung: { titel: "Die Rechnung bleibt am PC", zeilen: [], text: wert == null ? fehlt.satz : `${andereMiete ? "Du hast die Marktmiete geändert. Dieses Höchstgebot rechnet noch mit der alten, das neue kommt mit dem nächsten Paket vom PC." : "Im Paket steht nur das fertige Höchstgebot."} Deine Finanzwerte verlassen den PC nicht.` } };
  }

  // ---------- Passt das Objekt zu einem Profil? ----------
  const freigroesse = x => { const g = x?.groesse || {}, arten = x?.arten || []; return { summe: Math.round(summe(Object.values(g), w => w) * 100) / 100, ganz: arten.length > 0 && arten.every(a => g[a] > 0) }; };
  const freiText = x => { const { summe: s, ganz } = freigroesse(x); return ganz ? `${x.w}, ${x.arten.length > 1 ? "zusammen " : ""}${flaeche(s)}` : x.w; };
  // Ein Garten im Edikt: dann scheidet das Objekt nicht aus, nur weil das Gutachten bloß einen Balkon nennt
  const GARTEN = /(?<!\b(?:auf|in|richtung|zum|gegen) (?:den |dem )?)\b(?:eigen|haus|wohnungs)?garten(?:anteil\p{L}*|fläche|benützung|wohnung)?(?!\p{L})/iu;
  const gartenLautEdikt = e => GARTEN.test([e.titel, ...(e.kategorien || []), e.beschreibung].filter(Boolean).join(" . "));
  // Ergebnis: null (gehört nicht dazu) oder {aus: [Grund, Quelle] | null, offen: [...], weit}
  function pruefe(profil, f, akte) {
    const e = f.e, art = f.art, l = f.lage, fa = akte?.fakten || {}, g = imGebiet(profil.gebiet, l), offen = [];
    if (g.ist === "nein") return null;
    if (art === "unklar") return g.ist === "ja" ? { aus: ["Art aus dem Edikt nicht erkennbar", "Edikt"], offen } : null;
    const raus = (grund, q) => ({ aus: [grund, q], offen, weit: g.ist === "weit", km: g.km });
    if (art === "mehrhaus" && profil.objekte.includes("wohnung") && /hausanteil/i.test((e.kategorien || []).join())) return raus("Nur ein Anteil am Haus, keine eigene Wohnung", "Edikt");
    if (!profil.objekte.includes(art)) return null;
    const fl = flaechenVon(e, akte, art), von = profil.wflVon || 0, bis = profil.wflBis || Infinity, passt = x => x.wert >= von && x.wert <= bis;
    if (art !== "grund" && (profil.wflVon || profil.wflBis)) {
      if (!fl.wohn.length) offen.push("Fläche");
      else if (!fl.wohn.some(passt)) { const x = fl.wohn.at(-1); return raus(`${flaeche(x.wert)}${x.art.includes("Edikt") ? "" : ` ${x.art}`}, gesucht ${x.wert < von ? `ab ${flaeche(von)}` : `bis ${flaeche(bis)}`}`, x.quelle); }
    }
    const mindest = profil.grundAb?.[art];
    if (mindest) {
      if (!fl.grund.length) offen.push("Grundstücksfläche");
      else if (!fl.grund.some(x => x.wert >= mindest)) return raus(`${flaeche(fl.gfl)} Grund, gesucht ab ${flaeche(mindest)}`, fl.grund[0].quelle);
    }
    if (profil.schaetzwertBis) {
      const p = preisVon(f, akte), wert = p.schaetzwert || (p.meistbot ? p.meistbot / RECHT.UEBERBOTSFEST : null);
      if (wert > profil.schaetzwertBis) return raus(p.schaetzwert ? `${p.basis} ${euro(p.schaetzwert)}, gesucht bis ${euro(profil.schaetzwertBis)}` : `Zuschlag um ${euro(p.meistbot)}, der Schätzwert liegt über ${euro(profil.schaetzwertBis)}`, p.basisQuelle || "Edikt");
      if (!wert) offen.push("Schätzwert");
    }
    const n = fa.nutzung;
    if (art === "wohnung" && (!n || n.st !== "gefunden" || n.art === "vermietet")) offen.push("Nutzung");
    if (profil.zimmerAb) {
      const z = fa.zimmer; if (!z) offen.push("Zimmer");
      else if (z.w < profil.zimmerAb) { if (z.gezaehlt || z.st !== "gefunden") offen.push("Zimmer"); else return raus(`${zimmerText(z)}, gesucht ab ${profil.zimmerAb}`, quelle(z)); }
    }
    const ueber = profil.freiflaecheUeber > 0 ? Number(profil.freiflaecheUeber) : 0;
    if (art !== "grund" && ((profil.freiflaeche && profil.freiflaeche !== "egal") || ueber)) {
      const x = fa.freiflaeche, garten = x?.arten?.includes("Garten") || /garten/i.test(x?.w || "");
      if (!x) offen.push(profil.freiflaeche === "garten" ? "Garten" : "Balkon oder Garten");
      else if (profil.freiflaeche === "garten" && !garten) { if (gartenLautEdikt(e)) offen.push("Garten"); else return raus(x.arten?.length ? `Nur ${x.w} gefunden, gesucht mit Garten` : "Kein Garten laut Gutachten", quelle(x)); }
      if (ueber && x) { // Zusammen zählen alle Freiflächen. Fehlt eine Größe, bleibt es offen.
        const { summe, ganz } = freigroesse(x);
        if (x.arten && !x.arten.length && !gartenLautEdikt(e)) return raus("Keine Freifläche laut Gutachten", quelle(x));
        if (summe <= ueber) { if (ganz && !gartenLautEdikt(e)) return raus(`${flaeche(summe)} ${x.w}, gesucht über ${flaeche(ueber)}`, quelle(x)); offen.push("Größe der Freifläche"); }
      }
    }
    return { aus: null, offen, weit: g.ist === "weit" || g.ist === "kein Ort", km: g.km, nahe: g.ort, gebietOffen: g.ist === "offen" };
  }
  const zimmerText = z => (z.kabinett ? `${z.w - z.kabinett > 1 ? `${z.w - z.kabinett} Zimmer` : "Zimmer"} und Kabinett` : z.w === 1 ? "1 Zimmer" : `${z.w} Zimmer`);

  // ---------- Lasten im Wortlaut ----------
  const HALT = /(?:Unter dem geringsten Gebot|Die verpflichtete|Der Verpflichtete|Die Verpflichtete|Zu der genannten|Zur Liegenschaft|Zu dieser Liegenschaft|Zu den Liegenschaften|An die dinglich|Das Vadium|Vadium\b|Als Vadium|Gemäß § 1[47]\d|Bieter|Biet(?:interessent|end)|Interessenten|Ein amtlicher|Die Liegenschaft (?:unterliegt|kann)|Es wird (?:darauf )?(?:hin|empfohlen)|Rechte an der Liegenschaft|In Abänderung|In Änderung|Es konnte kein|Es ist kein|Zubehör:|Hinweis|Gesamtfläche|Flächenwidmung|Grundstücksgröße|Wohnnutzfläche|Das geringste|Das Mindest|Liegenschaft mit|Schätzwert|Keine Option|Ein Verzicht|Die Option|Im Übrigen|Für die Versteigerung|Die Versteigerung|Besichtigung|Beschreibung|Der Schätzwert|Das Gutachten|Das Schätzgutachten|Alle Bieter|Personen|Zum Termin|Die Reihenfolge|Ausländ|Auf das|ACHTUNG|Bitte)/;
  function lastenVon(e) {
    for (const roh of [e.hinweise, e.beschreibung]) {
      const m = roh && /ohne anrechnung auf das meistbot/i.exec(roh); if (!m) continue;
      let t = roh.slice(m.index + m[0].length), kopf = /^[^:\n]{0,110}?(?:zu\s+übernehmen(?:de[nr]?)?(?:\s+(?:sind|ist))?(?:\s+(?:dingliche[nr]?\s+)?Lasten)?|übernommen)\s*(:|\n|(?=[-–•]|\d|C-?\s?L|die\s|allenfalls|zu\s+\w\)))\s*/i.exec(t);
      if (/^[^.\n]{0,90}(?:nicht auf\b|bestehen keine|bestehen nicht|keine Lasten|nicht vorhanden)/i.test(t) || (!kopf && /^\s*(?:sind\s+)?k\s?e\s?i\s?n\s?e/i.test(t))) return { text: "Keine Lasten.", quelle: "Edikt", keine: true };
      if (kopf) { t = t.slice(kopf[0].length); const h = HALT.exec(t.slice(2)); if (h) t = t.slice(0, h.index + 2); }
      else { const vor = roh.slice(0, m.index).split(/\n(?=[A-Z])|(?<=\.)\s+(?=[A-ZÄÖÜ])/).slice(-2).filter(s => !/staatsbürgerschaft|interessent|vadium|geringsten gebot findet|kostenersatz/i.test(s)).join(" "), rest = /^[^.\n]{0,80}\.?/.exec(t)[0]; t = vor + " ohne Anrechnung auf das Meistbot" + rest; }
      t = eins(t).replace(/^(?:[-–•→:\s]|dingliche Lasten:)+|[-–•→:\s]+$/g, "");
      if (!t || /^(?:-+|keine\.?|keine (?:lasten|belastungen)\.?|nichts\.?)$/i.test(t)) return { text: "Keine Lasten.", quelle: "Edikt", keine: true };
      if (/^keine option/i.test(t)) break;
      if (t.length > 1100) t = t.slice(0, 1100).replace(/\s\S*$/, "") + " … Der ganze Text steht im Edikt.";
      return { text: t, quelle: "Edikt" };
    }
    return { text: "nicht gefunden", quelle: "", stand: "nicht gefunden" };
  }

  // ---------- Besichtigung: das Datum steht im Edikt als freier Text ----------
  const MON = { jän: 1, jan: 1, feb: 2, mär: 3, apr: 4, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, nov: 11, dez: 12 };
  function besichtigungVon(e, heute) {
    const satz = !e.besichtigung && /[^.\n]*(?:\d\.[^.\n]*)*besichtig[^\n]{0,120}/i.exec((e.hinweise || "") + "\n" + (e.beschreibung || "")), t = eins(e.besichtigung || (satz ? satz[0] : ""));
    if (!t) return null;
    const p2 = n => String(n).padStart(2, "0"), aus = [];
    for (const m of t.matchAll(/(\d{1,2})\.\s?(?:(\d{1,2})\.\s?|(Jän|Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)[a-zä]*\.?\s)(20\d\d)/g)) {
      const vor = t.slice(Math.max(0, m.index - 45), m.index), nach = t.slice(m.index + m[0].length, m.index + m[0].length + 60);
      if (/(?:bis(?: zum| spätestens| längstens| inklusive)?|spätestens|vor dem|antrag[^.]*|versteigerungstermin[^.]*)\s*$/i.test(vor)) continue;
      const tag = `${m[4]}-${p2(m[2] || MON[m[3].toLowerCase()])}-${p2(m[1])}`;
      const u = /(\d{1,2})(?:[:.](\d{1,2}))?\s*(?:Uhr)?\s*(?:bis|–|-)\s*(\d{1,2})(?:[:.](\d{1,2}))?\s*Uhr|(\d{1,2})[:.](\d\d)\s*(?:Uhr)?(?:\s*(?:bis|–|-)\s*(\d{1,2})[:.](\d\d))?|(\d{1,2})\s*Uhr/i.exec(nach);
      let von = tag, bis = null;
      if (u) { const [h1, m1, h2, m2] = u[1] ? [u[1], u[2], u[3], u[4]] : u[5] ? [u[5], u[6], u[7], u[8]] : [u[9]]; if (h1 < 24) von = `${tag}T${p2(h1)}:${p2(m1 || 0)}`; if (h2 && h2 < 24) bis = `${tag}T${p2(h2)}:${p2(m2 || 0)}`; }
      aus.push({ von, bis });
    }
    if (!aus.length) return satz ? null : { text: t.slice(0, 400), von: null };
    aus.sort((a, b) => (a.von < b.von ? -1 : 1));
    // Gerichte vertippen sich im Jahr („2026“ statt „2027“). Dann gilt das Datum nicht als Termin, die App weist darauf hin.
    const letzter = aus.at(-1).von.slice(0, 10), termin = (e.termin || e.anbot_bis || "").slice(0, 10), jahrSpaeter = `${Number(letzter.slice(0, 4)) + 1}${letzter.slice(4)}`;
    if (termin && letzter < H.plus(termin, -200) && jahrSpaeter < termin && jahrSpaeter > H.plus(termin, -120)) return { text: t.slice(0, 400), von: null, falsch: letzter };
    const b = aus.find(x => x.von.slice(0, 10) >= heute) || aus.at(-1);
    return { ...b, vorbei: b.von.slice(0, 10) < heute, text: t.slice(0, 400) };
  }

  // Manche Gerichtsadresse enthält einen Namen, der beim Abruf geschwärzt wurde. Diese Lücke hilft niemandem und fällt weg.
  const saalVon = s => eins(s || "").replace(/\s+(?=,)/g, "").replace(/,(?=\S)/g, ", ").split(", ").map(x => (!x.includes("[…]") ? x : /saal/i.test(x) ? x.replace(/\s*\/?\s*\[…\]/g, "") : "")).filter(Boolean).join(", ");

  const ohneRest = s => (typeof s === "string" ? s.replace(/[\s,;]+$/, "") : s); // Aufzählungen enden im Edikt manchmal mit einem Komma

  // ---------- Ein Objekt für die Anzeige ----------
  const GEFUNDEN = "gefunden", OFFEN = "nicht gefunden";
  function titelVon(e, art) {
    const t = eins(e.titel), top = /\btop\s*(?:nr\.?\s*)?(\d[\w./-]*)/i.exec(t + " " + eins(e.beschreibung).slice(0, 160));
    if (!t || /\[…\]|exekution|gutachten|^exs\b|^(?:objekt|obj\.?|liegenschaft|ez|paket|gebäude|wohnungseigentum|immobilie)\b/i.test(t) || t.length > 60) return ARTEN[art] + (art === "wohnung" && top ? ` Top ${top[1]}` : "");
    // Manche Titel wiederholen die Adresse, oder es fehlt ein Abstand
    const rest = (e.adresse && t.startsWith(e.adresse) ? t.slice(e.adresse.length).replace(/^[\s,:–-]+/, "") : t).replace(/^Whg\.?\s/, "Wohnung ").replace(/\bTop(?=\d)/i, "Top ").replace(/(\d)\.(?=[A-ZÄÖÜ])/g, "$1. ");
    return !rest ? ARTEN[art] : /^(?:\d+\/\d+|[½¼¾]|hälfte|anteil)/i.test(rest) ? `${ARTEN[art]}, ${rest}` : rest;
  }
  function objekt(f, profil, pruefung, akte, einst, notiz, heute) {
    const e = f.e, fakten = akte?.fakten || {}, art = f.art, l = f.lage, fl = flaechenVon(e, akte, art), mr = art === "wohnung" ? mietrecht(fakten) : null;
    const o = {
      id: f.id, nr: f.nr, profil: profil.id, art, titel: titelVon(e, art), adresse: e.adresse || `KG ${e.kg || "?"}, EZ ${e.ez || "?"}`, plz: e.plz || "", ort: e.ort || l?.gemeinde || "", land: RECHT.LAND[e.land] || "", bezirk: l?.bezirk || null,
      gericht: e.gericht, az: e.az, saal: saalVon(e.saal), grundbuch: { kg: (e.kg || "").replace(/^\s*KG\s+/i, "") || null, ez: ohneRest(e.ez), blnr: ohneRest(e.blnr) }, termin: f.phase === "offen" ? e.termin : null, terminAlt: e.termin_alt, vadium: e.vadium || null,
      link: `https://edikte.justiz.gv.at/edikte/ex/exedi3.nsf/alldoc/${f.jetzt.id}!OpenDocument`, lage: l, gebietOffen: !!pruefung.gebietOffen, weit: !!pruefung.weit, km: pruefung.km, nahe: pruefung.nahe, offen: pruefung.offen, fakten, wfl: fl.wfl, gfl: fl.gfl, grundGeteilt: fl.geteilt, flaechen: fl.alle,
      status: notiz.status || null, notiz: notiz.notiz || "", gelesen: akte?.gelesen || null, bilder: akte?.bilder || [], klein: akte?.klein || null, lasten: lastenVon(e), zweck: profil.zweck, erstmals: e.erstmals,
      geprueft: akte?.geprueft?.punkte || [], dokumente: (akte?.dokumente || []).map(d => ({ id: d.id, seiten: d.seiten })), luecken: [...new Set(akte?.fehler || [])], anhaenge: Object.fromEntries(Object.entries(e.anhaenge || {}).map(([k, v]) => [k, v.length])),
    };
    o.verfahren = f.phase === "anbot" ? "Anbot" : f.phase === "ueberbot" ? "Überbot" : f.jetzt.art === "Verschiebung" ? "Verschiebung" : "Versteigerung";
    o.besichtigung = besichtigungVon(e, heute); const teil = teilVon(e, art); o.anteil = nurTeil(teil) ? teilText(teil) : null;
    o.preis = preisVon(f, akte);
    if (f.paket) o.paket = f.paket.map(t => ({ titel: titelVon(t.e, t.art), schaetzwert: t.e.schaetzwert, id: t.id }));
    if (f.phase === "anbot") { o.anbot = { bis: e.anbot_bis, ab: e.anbot_min, oeffnung: e.anbot_oeffnung || null }; o.preis.anbotAb = e.anbot_min; }
    if (f.phase === "ueberbot") { const ende = H.plus(e.bekannt, e.ueberbot_tage || 14); o.ueberbot = { bis: H.werktagDavor(ende), ende, ab: o.preis.ueberbotAb, meistbot: e.meistbot, sicherheit: Math.ceil(o.preis.ueberbotAb * 25) / 100, bekannt: e.bekannt }; }
    o.mietlage = art === "grund" ? null : mietlageVon(fakten.nutzung);
    if (mr) { o.mietrecht = mr; o.miete = o.mietlage?.art === "unbefristet" ? derzeitigeMiete(fakten, fl.wfl) : mieteVon(e, l, fakten, mr, einst); o.nachgereiht = profil.altbau === "nachreihen" && mr.art === "richtwert"; }
    const p = einst.fertig?.[f.id], r = einst.fertig ? fertig(p, !!p && p.miete !== undefined && p.miete !== (o.miete?.wert ?? null)) : RECHNUNG.rechnen(profil, o, einst); o.preis.hoechstgebot = r.hoechstgebot; if (r.fehlt) o.preis.fehlt = r.fehlt; o.rechnung = r.rechnung;
    if (mr) { // Ertragswert: am iPhone kommt der Zinssatz fertig aus dem Paket. Ältere Pakete haben keine Mietenliste, dort auch die Marktmiete.
      o.markt = { vorgabe: einst.fertig && !einst.paket?.mieten && !ortsmiete(l, einst) ? p?.markt || null : mieteVon(e, l, fakten, mr, einst, true), zins: einst.fertig ? p?.zins || null : RECHNUNG.zinsVon(l, einst), grenze: mr.art === "richtwert" ? RECHT.hoechstmiete(e.land) : null };
      o.ertrag = ertragVon(o, notiz.ertrag, einst);
    }
    o.stufe = H.band(o).stufe;
    o.vergleich = art === "wohnung" && l?.bezirk && o.wfl ? vergleichspreis(o) : null;
    o.kurz = kurz(o); o.warnungen = warnungen(o, e, f); o.angaben = angaben(o, e);
    Object.assign(o, urteil(o, e)); o.ablauf = ablauf(o, e, notiz, heute);
    return o;
  }
  // Wie das Gutachten auf seinen Wert kommt (bewertung in gutachten.py), je m² Wohnfläche
  const WERTE = { ertragswert: "Ertragswert", vergleichswert: "Vergleichswert", sachwert: "Sachwert", preis: "Vergleichspreis", boden: "Grundkostenanteil", herstellung: "Herstellungskosten" };
  const ertragVon = (o, eigen, einst) => ERTRAG.von(o, { eigen, annahmen: einst.ertrag, ...o.markt, heute: H.heute });
  function vergleichspreis(o) {
    const jahr = o.fakten.baubewilligung?.jahr || o.fakten.baujahr?.jahr, v = PREISE.finde(o.bezirk, o.wfl, jahr, !!o.fakten.freiflaeche); if (!v) return null;
    return { ...v, geringstes: o.preis.geringstes ? o.preis.geringstes / o.wfl : null, schaetzwert: o.preis.schaetzwert ? o.preis.schaetzwert / o.wfl : null, mein: o.preis.hoechstgebot ? o.preis.hoechstgebot / o.wfl : null, quelle: PREISE.quelle };
  }
  const stockText = o => { const s = o.fakten.stock, l = o.fakten.lift; return [s && !/\d\. (?:Stock|OG|Obergescho)/i.test(o.titel) && String(s.w).replace(/(\d)\. Obergeschoß/, "$1. Stock"), l && (l.w === "Lift" ? "Lift" : "kein Lift")].filter(Boolean).join(", "); };
  function kurz(o) {
    const f = o.fakten, teile = [];
    if (o.art === "grund") teile.push(o.gfl && `${flaeche(o.gfl)} Grund`, f.widmung?.w);
    else teile.push(o.wfl && flaeche(o.wfl), f.zimmer && zimmerText(f.zimmer), o.art === "wohnung" ? stockText(o) : o.gfl ? `${flaeche(o.gfl)} Grund` : o.grundGeteilt && `Anteil an ${flaeche(o.grundGeteilt)} Grund`, f.freiflaeche?.w);
    return teile.filter(Boolean).slice(0, 3).join(" · ") || "Fläche nicht gefunden";
  }

  // ---------- Angaben mit Quelle ----------
  function angaben(o, e) {
    const f = o.fakten, aus = [], wohnung = o.art === "wohnung", grund = o.art === "grund";
    const dazu = (gruppe, name, x, wert, immer = true) => { if (x) aus.push({ gruppe, name, wert: wert ?? String(x.w), quelle: quelle(x), stand: x.st || GEFUNDEN, zitat: x.z }); else if (immer) aus.push({ gruppe, name, wert: OFFEN, quelle: "", stand: OFFEN }); };
    const A = "Objekt", B = "Recht und Nutzung", C = "Haus und Kosten";
    for (const p of o.geprueft) dazu("Genau gelesen", p.thema, p.w && p); // mit /gutachten nachgelesen, siehe abruf/vertieft.py
    if (!grund) {
      dazu(A, "Räume", f.zimmer, f.zimmer && zimmerText(f.zimmer) + (f.zimmer.gezaehlt ? ", aus der Raumliste gezählt" : ""));
      if (wohnung) { dazu(A, "Lage im Haus", f.stock, f.stock && f.stock.w); dazu(A, "Lift", f.lift); }
      dazu(A, "Zustand", f.zustand); dazu(A, "Balkon oder Garten", f.freiflaeche, f.freiflaeche && freiText(f.freiflaeche));
    }
    if (!wohnung) { dazu(A, "Widmung", f.widmung); dazu(A, "Aufschließung", f.aufschliessung, undefined, grund); }
    if (!grund) {
      dazu(B, "Baubewilligung", f.baubewilligung, f.baubewilligung && datumJahr(String(f.baubewilligung.w))); if (f.baujahr || !f.baubewilligung) dazu(B, "Baujahr", f.baujahr);
      dazu(B, "Dachausbau bewilligt", f.dachausbau, f.dachausbau && datumJahr(String(f.dachausbau.w)), false);
      if (o.mietrecht) aus.push({ gruppe: B, name: "Mietzins", wert: o.mietrecht.text, quelle: quelle(o.mietrecht.f), stand: o.mietrecht.art === "offen" || o.mietrecht.st === "ungeklärt" ? "ungeklärt" : GEFUNDEN, zitat: o.mietrecht.f?.z });
    }
    const n = f.nutzung; dazu(B, "Nutzung", n, n && n.w + (n.bis ? ` bis ${datumJahr(n.bis)}` : ""), !grund);
    dazu(B, "Derzeitige Miete", f.mietzins, f.mietzins && `${euro(f.mietzins.w)} im Monat`, false);
    const b = o.besichtigung; if (!o.ueberbot) aus.push({ gruppe: B, name: "Besichtigung", wert: b?.von ? `${H.termin(b.von)}${b.bis ? ` bis ${H.zeit(b.bis)}` : ""}${b.vorbei ? ", schon vorbei" : ""}` : b?.falsch ? `${datumJahr(b.falsch)} laut Edikt, Jahr vermutlich falsch` : b ? "kein Datum genannt" : "kein Termin im Edikt", quelle: "Edikt", stand: b?.von ? GEFUNDEN : OFFEN, zitat: b?.text });
    if (o.grundbuch.blnr) aus.push({ gruppe: B, name: "Grundbuch", wert: `KG ${o.grundbuch.kg || e.kg_nr || "?"}, EZ ${o.grundbuch.ez || "?"}, BLNr ${eins(o.grundbuch.blnr)}`, quelle: "Edikt", stand: GEFUNDEN });
    if (wohnung) {
      const k = f.kosten; dazu(C, "Monatliche Kosten", k, k && euro(k.w) + (k.ruecklage ? " mit Rücklage" : "") + (k.heizung ? ", mit Heizung" : ""));
      dazu(C, "Rücklage des Hauses", f.ruecklage, f.ruecklage && euro(f.ruecklage.w));
      const d = f.darlehen; dazu(C, "Darlehen des Hauses", d, d && (typeof d.w === "number" ? euro(d.w) + (d.anteilig ? ", dein Anteil" : ", ganzes Haus") : "keines bekannt"));
      if (f.bewertung) dazu(C, "Wertermittlung", f.bewertung, WERTE[f.bewertung.w]);
      if (f.miete) dazu(C, "Marktmiete", f.miete, `${zahl(f.miete.w, 2)}${NB}€/m²`);
    }
    if (!grund) { dazu(C, "Heizung", f.heizung); const h = f.hwb; dazu(C, "Heizwärmebedarf", h, h && (typeof h.w === "number" ? `${zahl(h.w, h.w % 1 ? 1 : 0)} kWh/m² im Jahr` : String(h.w))); }
    dazu(C, "Rückstand", f.rueckstand, f.rueckstand && euro(f.rueckstand.w) + (f.rueckstand.gemeinde ? " bei der Gemeinde" : ""), false);
    if (o.preis.zubehoer) aus.push({ gruppe: C, name: "Zubehör", wert: `${euro(o.preis.zubehoer)}, ${o.preis.zubehoerExtra ? "zum Schätzwert dazugerechnet" : "im Schätzwert enthalten angenommen"}`, quelle: "Edikt", stand: GEFUNDEN });
    return aus;
  }

  // ---------- Warnungen ----------
  const BRUECHE = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅙": "1/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };
  // Stehen alle Anteile gemeinsam im Edikt (4 × 1/4), geht es um das ganze Objekt. Ergebnis: {z, n} oder null
  function anteilVon(e) {
    const ggt = (a, b) => (b ? ggt(b, a % b) : a), glatt = s => eins((s || "").replace(/[½⅓⅔¼¾⅕⅙⅛⅜⅝⅞]/g, x => ` ${BRUECHE[x]}`)); let z = 0, n = 1;
    for (const m of glatt(e.blnr).matchAll(/([^/]*?)(\d{1,5})\s?\/\s?(\d{1,6})/g)) {
      const mal = /jeweils|\bje\b/i.test(m[1]) ? Math.max(1, (m[1].match(/\d+/g) || []).length) : 1; z = z * m[3] + mal * m[2] * n; n *= Number(m[3]); const t = ggt(z, n); z /= t; n /= t;
    }
    if (z) return { z, n, sicher: true };
    // Nennt der Text zu jeder BLNr ihren Anteil und ergibt das zusammen eins, geht es ebenfalls um das ganze Objekt
    const jeBlnr = new Map(), alles = glatt(`${e.beschreibung || ""} ${e.hinweise || ""}`), nummern = glatt(e.blnr).match(/\d+/g) || [];
    for (const m of alles.matchAll(/(\d{1,5})\s?\/\s?(\d{1,6})\s?[-–]?\s?Anteile?\s?(?:zu|an|,)?\s?B-?\s?LNr\.?\s?(\d{1,3})\b/gi)) if (nummern.includes(m[3])) jeBlnr.set(m[3], m[1] / m[2]);
    for (const m of alles.matchAll(/(?:Blfd\.?\s?Nr\.?|B-?\s?LNr\.?)\s?(\d{1,3})\s?[-–,:(]?\s?(\d{1,5})\s?\/\s?(\d{1,6})\s?-?\s?Anteil/gi)) if (nummern.includes(m[1])) jeBlnr.set(m[1], m[2] / m[3]);
    if (jeBlnr.size && jeBlnr.size === new Set(nummern).size && Math.abs(summe([...jeBlnr.values()], x => x) - 1) < 1e-6) return { z: 1, n: 1, sicher: true };
    // Steht der Anteil im Titel, gilt er. Ausgenommen ist ein Anteil, der zum Objekt dazugehört, etwa an der Zufahrt.
    const titel = glatt(e.titel), t = `${titel} | ${glatt(e.beschreibung)} | ${glatt(e.hinweise)}`, HAELFTE = /hälfte-?\s?(?:anteil|eigentum)/i;
    const imTitel = (/anteil(?!ig)/i.test(titel) || HAELFTE.test(titel)) && !/anteile?n?s?\s+(?:an|am|der|des)\s+(?:\S+\s+){0,2}\S*(?:weg|zufahrt|stra(?:ß|ss)e|garage|stellpl|parkpl|allgemein)/i.test(titel);
    const genannt = imTitel || /hausanteil/i.test((e.kategorien || []).join()), laut = /liegenschaftsanteil/i.test(e.wegen || ""), mehrere = /\d\D+\d/.test(e.blnr || "");
    const brueche = s => [...new Set([...s.matchAll(/(\d{1,5})\s?\/\s?(\d{1,6})\s?(?:[`´'-]?s?tel)?[\s–-]*(?:mit)?(?:eigentums)?anteil/gi), ...s.matchAll(/anteils?(?:es)? von (\d{1,5})\s?\/\s?(\d{1,6})/gi)].filter(m => Number(m[1]) < Number(m[2])).map(m => `${m[1]}/${m[2]}`))];
    const b = imTitel && brueche(titel).length ? brueche(titel) : brueche(t), [x, y] = b.length === 1 ? b[0].split("/").map(Number) : [];
    if (genannt || laut) {
      if (x) return { z: x, n: y, sicher: true };
      if (HAELFTE.test(titel) || (HAELFTE.test(t) && !/gesamtliegenschaft/i.test(t))) return { z: 1, n: 2, sicher: true };
      return genannt || b.length ? { sicher: true } : { sicher: false, mehrere };
    }
    return x && !mehrere && !/gesamte Liegenschaft/i.test(t) ? { z: x, n: y, sicher: false, mehrere } : null; // nur nebenbei erwähnt: nachfragen
  }
  // Beim Wohnungseigentum gehört ein Anteil immer dazu, sonst fehlt der Rest des Objekts
  const teilVon = (e, art) => (art === "wohnung" || /wohnungseigentum/i.test((e.kategorien || []).join()) ? null : anteilVon(e)), nurTeil = t => !!t && t.sicher && !(t.z >= t.n), teilText = t => (t.z ? `ein Anteil von ${t.z}/${t.n}` : "laut Edikt ein Anteil");
  function warnungen(o, e, f) {
    const w = [], x = o.fakten, selbst = o.zweck === "selbst", dazu = (stufe, titel, text, q = "Edikt", zitat) => w.push({ stufe, titel, text, quelle: q, zitat }), aus = (stufe, k, titel, text) => x[k] && dazu(stufe, titel, text, quelle(x[k]), x[k].z);
    const p = o.preis, verh = p.schaetzwert && e.geringstes && o.verfahren !== "Überbot" ? e.geringstes / p.schaetzwert : 0, n = x.nutzung, wohnung = o.art === "wohnung", haus = o.art === "haus" || o.art === "reihenhaus", gericht = "Beim Gericht nachfragen.";
    if (o.ueberbot) dazu("stopp", "Ein Überbot bindet", `Mindestens Meistbot plus 25${NB}%. Ein Viertel des Preises als Sicherheit binnen sieben Tagen nach Aufforderung. Kein Rücktritt, Ordnungsstrafe bis 10.000${NB}€.`, "§§\u00a0195, 196 EO");
    // Nutzung
    if (n?.art === "unbefristet") dazu(n.st === GEFUNDEN ? "stopp" : "achtung", n.st === GEFUNDEN ? "Unbefristet vermietet" : "Vielleicht unbefristet vermietet", "Der Mietvertrag geht auf den Ersteher über. Selbst einziehen oder neu vermieten geht dann nicht einfach.", quelle(n), n.z);
    else if (n?.art === "befristet") dazu(selbst ? "achtung" : "hinweis", `Vermietet${n.bis ? ` bis ${datumJahr(n.bis)}` : ", befristet"}`, "Der Mietvertrag geht auf den Ersteher über.", quelle(n), n.z);
    else if (n && (n.st !== GEFUNDEN || n.art === "vermietet" || n.art === "angenommen")) dazu("achtung", "Nutzung ungeklärt", n.art === "angenommen" ? "Das Gutachten nimmt nur an, dass kein Mietvertrag besteht. Das Risiko trägt der Ersteher." : `Ob und wie lange vermietet ist, steht nicht fest. ${gericht}`, quelle(n), n.z);
    else if (!n && !["grund"].includes(o.art) && o.gelesen) dazu("achtung", "Nutzung ungeklärt", `${o.dokumente.length ? "Im Gutachten wurde nicht gefunden" : "Am Edikt hängt kein Gutachten, und es sagt nicht"}, wer das Objekt nutzt. ${gericht}`, "");
    // Eigentum
    if (/baurecht/i.test((e.kategorien || []).join() + (e.wegen || "") + (e.titel || ""))) dazu("stopp", "Baurecht", "Du ersteigerst nicht den Grund, sondern ein Recht auf Zeit mit laufendem Bauzins.");
    else aus("achtung", "baurecht", "Baurecht im Gutachten genannt", "Prüfen, ob du nur ein Recht auf Zeit mit laufendem Bauzins ersteigerst.");
    if (/superädifikat/i.test((e.kategorien || []).join() + (e.titel || ""))) dazu("stopp", "Superädifikat", "Das Gebäude steht auf fremdem Grund.");
    else aus("achtung", "superaedifikat", "Superädifikat im Gutachten genannt", "Ein Gebäude steht vielleicht auf fremdem Grund.");
    const teil = teilVon(e, o.art);
    if (nurTeil(teil)) dazu("stopp", "Nur ein Miteigentumsanteil", `Versteigert wird ${teilText(teil)}. Der Rest gehört anderen Personen.`);
    else if (teil && !teil.sicher) dazu(teil.mehrere ? "hinweis" : "achtung", "Vielleicht nur ein Anteil", `Das Edikt nennt einen Anteil${teil.z ? ` von ${teil.z}/${teil.n}` : ""} (BLNr ${eins(e.blnr) || "fehlt"}). Prüfen, ob damit das ganze Objekt versteigert wird.`);
    const teilung = !!o.anbot || /gemeinschaftlichen liegenschaft/i.test(e.wegen || ""); // Schriftliche Anbote kennt nur § 352b EO, also die Teilungsversteigerung
    if (teilung || x.teilung) dazu("achtung", "Teilungsversteigerung", "Lasten im Grundbuch bleiben ohne Anrechnung auf das Meistbot bestehen (§\u00a0352a EO).", teilung ? "Edikt" : quelle(x.teilung), x.teilung?.z);
    else if (verh >= 0.745) dazu("achtung", `Geringstes Gebot bei ${H.prozent(verh)}`, `Ab 75${NB}% kann es eine Teilungsversteigerung sein. Dann bleiben Lasten im Grundbuch bestehen (§\u00a0352a EO). ${gericht}`);
    if (o.paket) dazu("hinweis", `Paket aus ${o.paket.length} Objekten`, `Gemeinsam ausgeboten: ${o.paket.map(t => `${t.titel}${t.schaetzwert ? ` (${rund(t.schaetzwert)})` : ""}`).join(", ")}.`);
    aus("achtung", "wohnrecht", "Wohnrecht oder ähnliches Recht", "Prüfen, ob es bestehen bleibt.");
    aus("achtung", "bauzwang", "Bauzwang, Vorkaufs- oder Wiederkaufsrecht", "Bei Gemeinde und Gericht nachfragen.");
    // Bau und Zustand
    aus("achtung", "bauverbot", "Bauverbot oder Aufschließungsgebiet", "Vor dem Bieten bei der Gemeinde fragen, ob und wann gebaut werden darf.");
    // Im Grünland (in manchen Ländern: Freiland) ist Bauen die Ausnahme
    const offenesLand = /(Freiland|Grünland)$/.exec(x.widmung?.w || "")?.[1], teils = offenesLand && /teils/.test(x.widmung.w);
    if (offenesLand) dazu(o.art === "grund" && !teils ? "achtung" : "hinweis", `${teils ? "Teilweise" : "Gewidmet als"} ${offenesLand}`, o.art === "grund" ? "Dort darf nur ausnahmsweise gebaut werden. Vor dem Bieten bei der Gemeinde fragen, was erlaubt ist." : "Zubau und Umbau sind dort nur begrenzt möglich. Bei der Gemeinde fragen, was erlaubt ist.", quelle(x.widmung), x.widmung.z);
    if (x.gefahr) dazu("achtung", { Hochwasser: "Hochwasser", Lawine: "Lawinengefahr", Bodenbewegung: "Unsicherer Baugrund", Altlast: "Altlast", Gefahrenzone: "Gefahrenzone" }[x.gefahr.w] || x.gefahr.w, "Das Gutachten nennt eine Gefahr für dieses Grundstück.", quelle(x.gefahr), x.gefahr.z);
    aus("achtung", "maengel", x.maengel ? String(x.maengel.w) : "", "Vor dem Bieten ansehen.");
    aus("achtung", "abweichung", "Anders gebaut als bewilligt", "Bei der Gemeinde klären, was genehmigt ist und was eine Änderung kostet.");
    aus("achtung", "konsens", "Bauteile ohne Bewilligung", "Das Gutachten nennt Bauten oder Umbauten ohne Bewilligung.");
    if (x.zustand && /rohbau|abbruch|stark sanierung/i.test(x.zustand.w)) dazu("achtung", String(x.zustand.w).replace(/^./, c => c.toUpperCase()), "Vor dem Bieten die Kosten schätzen lassen.", quelle(x.zustand), x.zustand.z);
    aus("achtung", "zutritt", "Innen nicht besichtigt", "Der Sachverständige war nicht im Inneren. Der Zustand ist nur angenommen.");
    // Haus und Geld
    if (x.ruecklage && x.ruecklage.w < 0) dazu("achtung", "Rücklage im Minus", `Dem Haus fehlen ${rund(-x.ruecklage.w)}.`, quelle(x.ruecklage), x.ruecklage.z);
    if (typeof x.darlehen?.w === "number") dazu("hinweis", "Darlehen des Hauses", x.darlehen.anteilig ? `Dein Anteil von ${rund(x.darlehen.w)} kommt zum Preis dazu.` : `Das Haus schuldet ${rund(x.darlehen.w)}. Dein Anteil wurde nicht gefunden.`, quelle(x.darlehen), x.darlehen.z);
    if (x.rueckstand) dazu(x.rueckstand.w > 3000 ? "achtung" : "hinweis", "Offener Rückstand", `${rund(x.rueckstand.w)}${x.rueckstand.gemeinde ? " bei der Gemeinde" : " bei der Hausverwaltung"}. Klären, was der Ersteher übernehmen muss.`, quelle(x.rueckstand), x.rueckstand.z);
    aus("hinweis", "foerderung", "Förderung", "Prüfen, ob eine Bindung oder Rückzahlung offen ist.");
    if (o.mietrecht?.art === "offen" && o.zweck === "vermieten" && o.gelesen) dazu("achtung", "Mietzins ungeklärt", "Baubewilligung und Baujahr wurden nicht gefunden. Gerechnet ist mit freier Miete.", "");
    if (ustOption(e)) dazu("achtung", "Umsatzsteuer möglich", `Die verpflichtete Partei verzichtet auf die Steuerbefreiung. Klären, ob 20${NB}% Umsatzsteuer dazukommen.`);
    if (!o.lasten.keine && !o.lasten.stand) dazu("hinweis", "Lasten zu übernehmen", "Der Wortlaut steht unter „Lasten“.");
    // Grundverkehr nur dort, wo selbst genutzt oder gebaut wird
    const gv = RECHT.GRUNDVERKEHR[e.land];
    if (gv && selbst && (haus || o.art === "grund")) dazu("hinweis", "Grundverkehr", [gv.frei, o.art === "grund" && gv.bau, gv.zuschlag].filter(Boolean).join(" "), gv.quelle);
    const b = o.besichtigung;
    if (b?.falsch) dazu("achtung", "Besichtigung mit falschem Jahr", `Im Edikt steht der ${datumJahr(b.falsch)}, vermutlich ist ein Jahr später gemeint. ${gericht}`, "Edikt", b.text);
    else if (b && !b.von && !o.ueberbot) dazu("hinweis", "Besichtigung ohne Datum", `Das Edikt nennt kein Datum. ${gericht}`, "Edikt", b.text);
    else if (!o.ueberbot && (!b || b.vorbei)) dazu("hinweis", b ? "Besichtigung ist vorbei" : "Keine Besichtigung angekündigt", b ? "Einen eigenen Termin kann das Gericht auf Antrag festlegen." : "Beim Gericht eine Besichtigung beantragen.");
    if (o.gebietOffen) dazu("hinweis", "Lage ungenau", "Die Gemeinde ließ sich nicht sicher bestimmen.");
    if (p.basisStand && p.basisStand !== GEFUNDEN) dazu("hinweis", "Verkehrswert unsicher", "Im Gutachten stehen mehrere mögliche Werte.", p.basisQuelle);
    const rang = { stopp: 0, achtung: 1, hinweis: 2 };
    return w.map((x, i) => [x, i]).sort((a, b) => rang[a[0].stufe] - rang[b[0].stufe] || a[1] - b[1]).map(x => x[0]);
  }
  function ustOption(e) {
    const t = eins((e.hinweise || "") + " " + (e.beschreibung || "")), m = /steuerbefreiung/i.exec(t); if (!m) return false;
    const vor = t.slice(Math.max(0, m.index - 230), m.index), nach = t.slice(m.index, m.index + 170), satz = vor.slice(Math.max(vor.lastIndexOf("artei"), vor.lastIndexOf("erpflichtete"), 0)) + nach.slice(0, (/verzicht\w*/i.exec(nach)?.index ?? 90) + 20);
    return /verzicht/i.test(satz) && !/\bnicht\b|\bkein|\bob\b/i.test(vor.slice(-230) + satz);
  }

  // ---------- Dafür, Dagegen, Kurzurteil ----------
  function urteil(o, e) {
    const x = o.fakten, plus = [], minus = [], wohnung = o.art === "wohnung", n = x.nutzung, jahr = x.baubewilligung?.jahr || x.baujahr?.jahr, dafuer = (g, t) => plus.push([g, t]), dagegen = (g, t) => minus.push([g, t]);
    if (n?.st === GEFUNDEN && ["leer", "bestandsfrei"].includes(n.art)) dafuer(9, "Steht leer oder ist bestandsfrei."); else if (n?.st === GEFUNDEN && n.art === "eigen") dafuer(5, "Kein Mietvertrag, vom Eigentümer bewohnt."); else if (n?.st === GEFUNDEN && n.art === "keinmiet") dafuer(7, "Kein Mietvertrag bekannt.");
    if (n?.art === "befristet" && o.zweck === "vermieten") dafuer(6, `Befristet vermietet${n.bis ? ` bis ${datumJahr(n.bis)}` : ""}${x.mietzins ? `, ${rund(x.mietzins.w)} im Monat` : ""}.`);
    if (wohnung) {
      if (o.mietrecht.art === "frei" && o.zweck === "vermieten") dafuer(8, `${jahr ? `Haus von ${jahr}` : "Neuerer Bau"}, Mietzins voraussichtlich frei.`); else if (jahr >= 1990) dafuer(6, `Haus von ${jahr}${x.lift?.w === "Lift" ? " mit Lift" : ""}.`);
      if (x.zimmer && x.freiflaeche && o.zweck === "selbst") dafuer(8, `${zimmerText(x.zimmer)}, ${freiText(x.freiflaeche)}.`); else if (x.freiflaeche) dafuer(4, `Mit ${freiText(x.freiflaeche)}.`);
      if (x.lift?.w === "Lift" && !(jahr >= 1990)) dafuer(3, "Mit Lift.");
      if (x.ruecklage?.w >= 60000) dafuer(5, `Das Haus hat ${rund(x.ruecklage.w)} Rücklage.`);
      if (o.vergleich?.schaetzwert && o.vergleich.schaetzwert < 0.8 * o.vergleich.wert) dafuer(3, `Schätzwert je m² unter dem Durchschnitt im Bezirk.`);
    } else {
      if (o.gfl >= 900) dafuer(6, `${flaeche(o.gfl)} Grund.`); if (/wohngebiet|dorfgebiet|kerngebiet/i.test(x.widmung?.w || "") && o.art === "grund") dafuer(6, `Gewidmet als ${x.widmung.w}.`);
      if (/^voll|^auf/.test(x.aufschliessung?.w || "")) dafuer(5, "Das Grundstück ist aufgeschlossen."); if (jahr >= 1990) dafuer(5, `Haus von ${jahr}.`);
      if (o.km != null && !o.weit) dafuer(4, `${zahl(o.km)} km von ${o.nahe}.`);
    }
    if (/neuwertig|^gut/i.test(x.zustand?.w || "")) dafuer(6, `Zustand laut Gutachten ${klein(String(x.zustand.w))}.`); if (typeof x.hwb?.w === "number" && x.hwb.w <= 50) dafuer(4, `Niedriger Heizwärmebedarf, ${zahl(x.hwb.w)} kWh/m².`);
    if (o.lasten.keine) dafuer(2, "Laut Edikt sind keine Lasten zu übernehmen.");
    if (o.ueberbot) dafuer(1, `Überbot möglich bis ${datum(o.ueberbot.bis)}`);
    // Dagegen: die schwersten Warnungen in eigenen Worten
    const kurzform = { "Nutzung ungeklärt": "Unklar, wer das Objekt nutzt.", "Unbefristet vermietet": "Unbefristet vermietet.", "Vielleicht unbefristet vermietet": "Vielleicht unbefristet vermietet.", "Nur ein Miteigentumsanteil": "Nur ein Anteil, der Rest gehört anderen.", Teilungsversteigerung: "Teilungsversteigerung: Lasten bleiben bestehen.", "Rücklage im Minus": "Die Rücklage des Hauses ist im Minus.", "Offener Rückstand": x.rueckstand && `Offener Rückstand von ${rund(x.rueckstand.w)}.`, "Mietzins ungeklärt": "Ungeklärt, ob der Mietzins frei ist.", "Umsatzsteuer möglich": "Umsatzsteuer könnte dazukommen." };
    const schwer = { Baurecht: 10, Superädifikat: 10, "Unbefristet vermietet": 10, "Nur ein Miteigentumsanteil": 10, "Bauverbot oder Aufschließungsgebiet": 9, "Gewidmet als Freiland": 9, "Gewidmet als Grünland": 9, "Nutzung ungeklärt": 8, "Vielleicht unbefristet vermietet": 8, "Rohbau oder nicht fertig": 8, Teilungsversteigerung: 7 };
    for (const w of o.warnungen) if (w.stufe !== "hinweis" && w.titel !== "Ein Überbot bindet") dagegen(schwer[w.titel] || 5, /^Geringstes Gebot bei/.test(w.titel) ? `${w.titel}, vielleicht eine Teilungsversteigerung.` : kurzform[w.titel] || `${w.titel}${w.quelle.startsWith("Gutachten") ? " laut Gutachten" : ""}.`);
    if (o.nachgereiht || o.mietrecht?.art === "richtwert" && o.zweck === "vermieten") dagegen(7, `Altbau: Miete voraussichtlich höchstens Richtwert minus 25${NB}%.`);
    if (/sanierungsbedürftig|abgewohnt/i.test(x.zustand?.w || "") && !/stark/i.test(x.zustand.w)) dagegen(5, `Zustand laut Gutachten ${klein(String(x.zustand.w))}.`);
    if (wohnung && x.lift?.w === "kein Lift" && /[3-9]\. (?:Ober|Stock|Dach)|dachgeschoß/i.test(x.stock?.w || "")) dagegen(6, `${String(x.stock.w).replace(/(\d)\. Obergeschoß/, "$1. Stock")} ohne Lift.`);
    if (typeof x.hwb?.w === "number" && x.hwb.w >= 150) dagegen(4, `Hoher Heizwärmebedarf, ${zahl(x.hwb.w)} kWh/m².`);
    if (x.zimmer && o.offen.includes("Zimmer")) dagegen(6, `Nur ${zimmerText(x.zimmer)} gefunden, bitte prüfen.`);
    const fehlend = o.offen.filter(k => !["Nutzung", "Garten", "Balkon oder Garten", "Größe der Freifläche"].includes(k) && !(k === "Zimmer" && x.zimmer)); if (o.offen.includes("Garten") && o.gelesen) dagegen(9, x.freiflaeche ? "Garten nur im Edikt erwähnt, bitte prüfen." : "Garten nicht gefunden, bitte prüfen."); if (o.offen.includes("Größe der Freifläche") && o.gelesen) dagegen(9, `Größe nicht gefunden: ${x.freiflaeche.w}, bitte prüfen.`); if (o.offen.includes("Balkon oder Garten") && o.gelesen) dagegen(9, "Balkon oder Garten nicht gefunden, bitte prüfen."); if (fehlend.length && o.gelesen) dagegen(4, `Nicht gefunden: ${fehlend.join(", ")}.`);
    if (!o.gelesen) dagegen(3, "Das Gutachten ist noch nicht gelesen.");
    if (typeof x.darlehen?.w === "number" && x.darlehen.anteilig) dagegen(3, `Anteil am Darlehen des Hauses: ${rund(x.darlehen.w)}.`);
    if (!minus.length && !o.ueberbot) { const b = o.besichtigung; if (!b?.von) dagegen(1, "Kein Datum für die Besichtigung."); else if (b.vorbei) dagegen(1, "Die Besichtigung ist schon vorbei."); }
    const sort = l => l.map((x, i) => [...x, i]).sort((a, b) => b[0] - a[0] || a[2] - b[2]).map(x => x[1]);
    const p = sort(plus), m = sort(minus), achtung = o.warnungen.filter(w => w.stufe === "achtung").length, stopp = o.warnungen.some(w => w.stufe === "stopp" && w.titel !== "Ein Überbot bindet");
    const passung = o.stufe === "zuwenig" || stopp ? "schwach" : !o.gelesen || o.offen.length || n?.st === "ungeklärt" || o.stufe === "fehlt" ? "offen" : achtung || o.nachgereiht ? "mit Abstrichen" : "gut";
    const preis = o.ueberbot ? (o.stufe === "fest" ? "Ein Überbot ist mit deinem Höchstgebot möglich." : o.stufe === "zuwenig" ? "Ein Überbot liegt über deinem Höchstgebot." : `${o.preis.fehlt?.kurz || "Angaben fehlen"}, daher noch kein Höchstgebot.`)
      : { fest: o.anbot ? "Das Mindestanbot passt zu deinem Höchstgebot." : "Mit deinem Höchstgebot wärst du überbotsfest.", knapp: "Das geringste Gebot passt, aber du bleibst überbietbar.", fehlt: `${o.preis.fehlt?.kurz || "Angaben fehlen"}, daher noch kein Höchstgebot.`, zuwenig: `Rechnet sich nicht: Das ${o.anbot ? "Mindestanbot" : "geringste Gebot"} liegt über deinem Höchstgebot.` }[o.stufe];
    const punkt = o.anteil ? "" : m[0] && (achtung || stopp || !o.gelesen) ? m[0] : !o.gelesen ? "" : o.warnungen.length ? `Bisher keine schwere Warnung, aber ${o.warnungen.length === 1 ? "ein Hinweis" : `${o.warnungen.length} Hinweise`}.` : "Bisher keine Warnung gefunden.";
    return { dafuer: p[0] || "Bisher nichts Besonderes gefunden.", dafuerAlle: p.slice(0, 5), dagegen: m[0] || "Bisher nichts gefunden.", dagegenAlle: m.slice(0, 6), passung, kurzurteil: o.anteil ? "Versteigert wird nur ein Anteil, der Rest gehört anderen. Dafür gibt es kein Höchstgebot." : `${preis} ${punkt}`.trim() };
  }

  // ---------- Checkliste mit Datum ----------
  function ablauf(o, e, notiz, heute) {
    const s = [], getan = notiz.schritte || {}, frueher = (t, n) => { const d = H.werktagDavor(H.plus(t.slice(0, 10), -n)); return d < heute ? heute : d; };
    const dazu = (id, datum, text, zusatz = "", erledigt = false) => s.push({ id, datum, text, zusatz, erledigt: getan[id] ?? erledigt });
    const ort = o.saal ? `${o.gericht}, ${o.saal.replace(new RegExp(`^(?:BG|Bezirksgericht)\\s+[^,]*,\\s*`, "i"), "")}` : o.gericht, vadium = o.vadium ? `Vadium ${euro(o.vadium)}` : "Vadium";
    dazu("gutachten", null, o.gelesen && !o.dokumente.length ? "Gutachten beim Gericht erfragen" : "Gutachten im Original lesen", o.gelesen && !o.dokumente.length ? "am Edikt hängt keines" : o.dokumente.length ? `${o.dokumente.length === 1 ? "ein Gutachten" : `${o.dokumente.length} Gutachten`}, ${summe(o.dokumente, d => d.seiten)} Seiten` : "");
    const b = o.besichtigung; if (b?.von && !b.vorbei) dazu("besichtigung", b.von, "Besichtigung", b.bis ? `bis ${H.zeit(b.bis)}` : "");
    if (o.ueberbot) {
      const u = o.ueberbot;
      dazu("ueberbot", u.bis, `Überbot beim ${o.gericht} einbringen, mindestens ${euro(u.ab)}`, u.bis !== u.ende ? `letzter sicherer Tag, die Frist endet am ${datumJahr(u.ende)}` : "letzter Tag der Frist");
      dazu("sicherheit", null, `Sicherheit von mindestens ${euro(u.sicherheit)} leisten`, "binnen sieben Tagen nach Aufforderung"); dazu("zahlen", null, "Rest zahlen", "binnen zwei Monaten nach Rechtskraft (§\u00a0201 EO)");
    } else if (o.anbot) {
      const a = o.anbot; dazu("finanz", frueher(a.bis, 10), "Finanzierung schriftlich zusagen lassen");
      dazu("anbot", a.bis, `Schriftliches Anbot einbringen, mindestens ${euro(a.ab)}`, `im verschlossenen Kuvert an das ${o.gericht}`); if (a.oeffnung) dazu("oeffnung", a.oeffnung, "Öffnung der Anbote", ort);
      dazu("vadium", null, `${vadium} erlegen`, "nur bei höchstem Anbot, 14 Tage ab Aufforderung"); dazu("zahlen", null, "Meistbot zahlen", "binnen zwei Monaten nach Rechtskraft (§\u00a0201 EO)");
    } else if (o.termin) {
      dazu("finanz", frueher(o.termin, 14), "Finanzierung schriftlich zusagen lassen"); dazu("vadium", frueher(o.termin, 7), `${vadium} als Sparurkunde besorgen`, "10\u00a0% des Schätzwerts, §\u00a0179 EO");
      dazu("termin", o.termin, "Versteigerung", `${ort}. Lichtbildausweis und Staatsbürgerschaftsnachweis mitnehmen`); dazu("fristende", H.plus(o.termin.slice(0, 10), 14), "Ende der Überbotsfrist", "frühestens, 14 Tage ab Bekanntmachung des Zuschlags");
      dazu("zahlen", null, "Meistbot zahlen", "binnen zwei Monaten nach Rechtskraft (§\u00a0201 EO)");
    }
    return s;
  }

  // ---------- Fristen, Änderungen, Archiv ----------
  function fristenVon(objekte, heute) {
    const aus = [], dazu = (o, d, art, text) => d && d.slice(0, 10) >= heute && aus.push({ nr: o.nr, id: o.id, datum: d.slice(0, 10), zeit: d.length > 10 ? d.slice(11, 16) : null, art, text });
    for (const o of objekte) {
      if (o.status === "verworfen") continue;
      if (o.besichtigung?.von) dazu(o, o.besichtigung.von, "Besichtigung", `vor Ort${o.besichtigung.bis ? `, bis ${H.zeit(o.besichtigung.bis)}` : ""}`);
      if (o.termin) dazu(o, o.termin, "Versteigerung", [o.gericht, o.saal.replace(/^(?:BG|Bezirksgericht)\s+[^,]*,\s*/i, "")].filter(Boolean).join(", "));
      if (o.anbot) { dazu(o, o.anbot.bis, "Anbot", `Letzter Tag, mindestens ${euro(o.anbot.ab)}`); dazu(o, o.anbot.oeffnung, "Öffnung der Anbote", o.gericht); }
      if (o.ueberbot) dazu(o, o.ueberbot.bis, "Überbot", `Letzter sicherer Tag, ab ${euro(o.ueberbot.ab)}`);
    }
    return aus.sort((a, b) => (a.datum + (a.zeit || "00") < b.datum + (b.zeit || "00") ? -1 : 1));
  }
  const FELD = { termin: v => ["Neuer Termin", H.termin(v)], schaetzwert: v => ["Schätzwert geändert", `Jetzt ${euro(v)}.`], geringstes: v => ["Geringstes Gebot geändert", `Jetzt ${euro(v)}.`], anbot_bis: v => ["Neue Anbotsfrist", `Bis ${datum(v)}`], anbot_min: v => ["Mindestanbot geändert", `Jetzt ${euro(v)}.`], vadium: v => ["Vadium geändert", `Jetzt ${euro(v)}.`], flaeche: v => ["Fläche geändert", `Jetzt ${flaeche(v)}.`], saal: v => ["Neuer Ort der Versteigerung", eins(v)], gutachten: () => ["Neues Gutachten", "Beim Edikt liegt ein neues Gutachten."] };
  function aenderungenVon(f, o, seit, standAm) {
    const danach = t => !seit || t > seit.slice(0, 10) || (t === seit.slice(0, 10) && standAm > seit), e = f.jetzt;
    if (danach(e.erstmals)) {
      const erst = f.alle.length === 1;
      if (o.ueberbot) return [{ id: o.id, art: erst ? "neu" : "geändert", datum: e.erstmals, titel: "Überbot möglich", text: `Um ${euro(o.ueberbot.meistbot)} zugeschlagen. Überbot ab ${euro(o.ueberbot.ab)} bis ${datum(o.ueberbot.bis)}` }];
      if (o.anbot) return [{ id: o.id, art: erst ? "neu" : "geändert", datum: e.erstmals, titel: "Schriftliche Anbote", text: `Anbot bis ${datum(o.anbot.bis)}, mindestens ${euro(o.anbot.ab)}.` }];
      if (!erst) return [{ id: o.id, art: "geändert", datum: e.erstmals, titel: "Neuer Termin", text: H.termin(o.termin) }];
      return [{ id: o.id, art: "neu", datum: e.erstmals, titel: "Neuer Treffer", text: `Versteigerung ${H.termin(o.termin)}` }];
    }
    const v = (e.verlauf || []).filter(x => danach(x.am)); if (!v.length) return [];
    const felder = [...new Set(v.flatMap(x => Object.keys(x.vorher)))], am = v.at(-1).am;
    if (felder.includes("besichtigung") && o.besichtigung?.von && !o.besichtigung.vorbei) return [{ id: o.id, art: "geändert", datum: am, titel: "Besichtigung festgelegt", text: `${H.termin(o.besichtigung.von)}${o.besichtigung.bis ? ` bis ${H.zeit(o.besichtigung.bis)}` : ""}` }];
    const k = Object.keys(FELD).find(k => felder.includes(k) && (e[k] != null || k === "gutachten")); if (!k) return felder.some(x => x !== "kategorien") ? [{ id: o.id, art: "geändert", datum: am, titel: "Edikt geändert", text: "Angaben im Edikt wurden angepasst." }] : [];
    const [titel, text] = FELD[k](e[k]); return [{ id: o.id, art: "geändert", datum: am, titel, text }];
  }
  const NOETIG = 10;
  function archivVon(alle) {
    const f = [], gruppen = new Map(); let ohne = 0;
    for (const x of alle) {
      const e = x.e, mb = x.alle.filter(y => y.meistbot).at(-1); if (!mb) continue;
      if (!e.schaetzwert || x.paket) { ohne++; continue; }
      const z = { id: x.id, ort: e.ort || "", land: RECHT.LAND[e.land] || "ohne Land", art: ARTEN[x.art], datum: mb.bekannt || mb.erstmals, meistbot: mb.meistbot, geringstes: e.geringstes || e.schaetzwert / 2, schaetzwert: e.schaetzwert, quote: mb.meistbot / e.schaetzwert };
      f.push(z); const k = `${z.land}|${z.art}`; if (!gruppen.has(k)) gruppen.set(k, []); gruppen.get(k).push(z);
    }
    f.sort((a, b) => (a.datum < b.datum ? 1 : -1));
    const g = [...gruppen].map(([k, l]) => { const [land, art] = k.split("|"), q = l.map(x => x.quote).sort((a, b) => a - b); return { land, art, zahl: l.length, quote: l.length >= NOETIG ? summe(l, x => x.quote) / l.length : null, von: l.length >= NOETIG ? q[0] : null, bis: l.length >= NOETIG ? q.at(-1) : null }; }).sort((a, b) => b.zahl - a.zahl);
    return { faelle: f, gruppen: g, ohne, noetig: NOETIG };
  }

  // ---------- Alles zusammen ----------
  function sichten(daten) {
    const { edikte, akten, heute } = daten, roh = einstellungenVon(daten.einstellungen), einst = { ...roh, mieten: mietenVon(roh, daten.notizen) }, alle = faelle(edikte.edikte); H.heute = heute;
    for (const f of alle) { f.phase = phase(f, heute); f.art = objektart(f.e); }
    const offene = alle.filter(f => ["offen", "anbot", "ueberbot"].includes(f.phase)); pakete(offene);
    for (const f of offene) {
      f.lage = lageVon(f.e); f.akte = akten?.[f.nr] || null; f.aus = null; f.raus = []; f.treffer = null;
      for (const p of einst.profile) {
        const r = pruefe(p, f, f.akte); if (!r) continue;
        if (!r.aus) { if (!f.treffer || (f.treffer.r.weit && !r.weit)) f.treffer = { p, r }; if (!r.weit) break; } else { f.raus.push({ p, r }); f.aus = f.aus || { p, r }; }
      }
    }
    // Im Paket zählt das Objekt, das zu einem Profil passt. Stehen mehrere zur Wahl, das wertvollste.
    for (const f of offene) if (f.paket && f.treffer && f.paket.some(x => x !== f && x.treffer && ((x.e.schaetzwert || 0) > (f.e.schaetzwert || 0) || ((x.e.schaetzwert || 0) === (f.e.schaetzwert || 0) && x.nr < f.nr)))) f.treffer = null;
    return { alle, offene, einst };
  }
  // Für diese Fälle lädt der Abruf Gutachten und Bilder: Treffer und alles, wofür ein Status gesetzt ist
  function kandidaten(daten) {
    const n = daten.notizen?.objekte || {}, { offene } = sichten(daten);
    return offene.filter(f => (f.treffer && !f.treffer.r.weit) || (n[f.id]?.status && n[f.id].status !== "verworfen"))
      .map(f => ({ nr: f.nr, id: f.id, tag: f.e.termin || f.e.anbot_bis || f.e.bekannt || "9" })).sort((a, b) => a.tag.localeCompare(b.tag)); // das Dringendste zuerst
  }
  // Seit wann der Fall vorbei ist: Zuschlag, Entfall, verschwundenes Edikt oder verstrichener Termin
  const erledigtAm = f => (f.e.meistbot ? f.jetzt.bekannt || f.jetzt.erstmals : f.phase === "weg" ? f.jetzt.weg : f.phase === "entfallen" ? (f.jetzt.verlauf || []).at(-1)?.am || f.jetzt.erstmals : f.e.termin || f.e.anbot_bis || f.jetzt.erstmals || "").slice(0, 10);
  function aufbereiten(daten) {
    const { edikte, heute } = daten, notizen = daten.notizen || {}, n = notizen.objekte || {}, st = edikte.stand, { alle, offene, einst } = sichten(daten);
    const seit = notizen.davor || st.davor || null, objekte = [], ausgeschieden = [], aenderungen = [], pf = Object.fromEntries(einst.profile.map(p => [p.id, p]));
    for (const f of offene) {
      const notiz = n[f.id] || {};
      if (f.treffer || (notiz.status && notiz.status !== "verworfen")) {
        const t = f.treffer || { p: f.aus?.p || einst.profile.find(p => p.objekte.includes(f.art)) || einst.profile[0] || { id: "", zweck: "selbst" }, r: { offen: [], weit: false } }, o = objekt(f, t.p, t.r, f.akte, einst, notiz, heute);
        objekte.push(o); if (!o.weit) aenderungen.push(...aenderungenVon(f, o, seit, st.am));
      } else for (const { p, r } of f.raus) { // je Suchprofil ein eigener Grund
        if (r.weit) continue; const [grund, q] = r.aus;
        ausgeschieden.push({ id: f.id, nr: f.nr, profil: p.id, titel: titelVon(f.e, f.art), adresse: f.e.adresse || `KG ${f.e.kg || "?"}, EZ ${f.e.ez || "?"}`, plz: f.e.plz || "", ort: f.e.ort || "", termin: f.e.termin || f.e.anbot_bis || (f.e.bekannt && H.plus(f.e.bekannt, 14)), grund, quelle: q, link: `https://edikte.justiz.gv.at/edikte/ex/exedi3.nsf/alldoc/${f.jetzt.id}!OpenDocument`, neu: !!seit && f.e.erstmals > seit.slice(0, 10) });
      }
    }
    // Beobachtete Objekte, deren Termin vorbei ist oder deren Edikt verschwunden ist, gehen nicht still verloren
    const erledigt = alle.filter(f => !["offen", "anbot", "ueberbot"].includes(f.phase) && n[f.id]?.status && n[f.id].status !== "verworfen").map(f => ({
      id: f.id, nr: f.nr, titel: titelVon(f.e, f.art), adresse: f.e.adresse || "", ort: f.e.ort || "", meistbot: f.e.meistbot || null, schaetzwert: f.e.schaetzwert || null, status: n[f.id].status, datum: erledigtAm(f),
      link: `https://edikte.justiz.gv.at/edikte/ex/exedi3.nsf/alldoc/${f.jetzt.id}!OpenDocument`,
      text: f.e.meistbot ? `Zugeschlagen um ${euro(f.e.meistbot)}.` : f.phase === "entfallen" ? "Der Termin entfällt." : f.phase === "weg" ? "Das Edikt ist nicht mehr veröffentlicht." : "Der Termin ist vorbei. Das Ergebnis steht noch nicht in der Ediktsdatei.",
    }));
    erledigt.sort((a, b) => (a.datum < b.datum ? 1 : -1));
    const nah = objekte.filter(o => !o.weit), arten = st.arten || {};
    return {
      heute, seit, abruf: { am: st.am, voll: st.voll, edikte: st.zahl, termine: offene.filter(f => f.phase === "offen").length, zuschlaege: Object.entries(arten).filter(([k]) => /zuschlag/i.test(k)).reduce((s, [, z]) => s + z, 0), meldungen: st.meldungen || [], gelesen: nah.filter(o => o.gelesen).length, treffer: nah.length },
      profile: einst.profile.map(p => ({ id: p.id, name: p.name, umkreisFehlt: p.gebiet.art === "umkreis" && !p.gebiet.orte?.length })), profil: pf,
      objekte: H.sortiert(nah), weit: H.sortiert(objekte.filter(o => o.weit)), ausgeschieden: ausgeschieden.sort((a, b) => (a.termin || "9" ) < (b.termin || "9") ? -1 : 1), erledigt,
      aenderungen: aenderungen.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : (a.titel === "Überbot möglich" ? 0 : 1) - (b.titel === "Überbot möglich" ? 0 : 1))), fristen: fristenVon(nah, heute), archiv: archivVon(alle),
    };
  }

  const R = { ANNAHMEN: RECHNUNG?.ANNAHMEN, ARTEN, setzeOrte, ortsname, einstellungenVon, mietenVon, anteilVon, aufbereiten, kandidaten, sichten, objektart, lastenVon, besichtigungVon, mietrecht, WERTE, ertragVon, preisVon, lageVon, imGebiet, faelle, phase, pakete, ustOption, km };
  wurzel.REGELN = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})(typeof globalThis !== "undefined" ? globalThis : this);
