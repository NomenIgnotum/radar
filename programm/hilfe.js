// Zahlen, Daten, Fristen und Preisband. Reine Rechnung ohne Aussehen, läuft im Browser und im Abruf.
(function (wurzel) {
  "use strict";
  const NB = "\u00a0";
  const TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  const TAGE_LANG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const MONATE = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const H = { heute: null }; // H.heute setzt, wer aufbereitet: „2027-01-31“

  // ---------- Zahlen ----------
  H.zahl = (n, stellen = 0) => {
    const [ganz, rest] = Math.abs(n).toFixed(stellen).split(".");
    return (n < 0 && Number(Math.abs(n).toFixed(stellen)) ? "−" + NB : "") + ganz.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (rest ? "," + rest : "");
  };
  H.euro = n => H.zahl(n, Number.isInteger(n) ? 0 : 2) + NB + "€";                    // 100.000 €
  H.rund = n => H.zahl(Math.round(n)) + NB + "€";
  H.flaeche = n => { const r = Math.round(n * 10) / 10; return H.zahl(r, Number.isInteger(r) ? 0 : 1) + NB + "m²"; };   // 50,5 m²
  H.prozent = (n, stellen = 0) => { const w = H.zahl(n * 100, stellen); return (stellen ? w.replace(/,?0+$/, "") : w) + NB + "%"; };
  // Tausenderpunkte und Komma wie in Österreich üblich. „3.6“ gilt auch. Leer: null, keine Zahl: NaN.
  H.zahlAus = s => {
    let x = s.replace(/[\s\u00a0€%]|m²/g, ""); if (!x) return null;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, ""); x = x.replace(",", ".");
    return /^\d+(\.\d+)?$/.test(x) ? Number(x) : NaN;
  };
  H.knapp = (w, stellen) => H.zahl(w, stellen).replace(/(,\d*?)0+$/, "$1").replace(/,$/, ""); // 14,50 wird 14,5
  H.text = s => String(s ?? "").replace(/[&<>"']/g, z => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]);

  // Beisammen bleiben: Zahl und Einheit, „1. Jänner“, „Fr 1.1.“, „BG Musterdorf“. Ein Mittelpunkt beginnt nie eine Zeile.
  H.zusammen = s => String(s ?? "").replace(/ · /g, "\u00a0· ").replace(/(\d) (?=(m²|€|%|kWh|Tage|Zimmer|km))/g, "$1\u00a0").replace(/(^|\D)(\d{1,2}\.|Mo|Di|Mi|Do|Fr|Sa|So|BG|S\.|EZ|KG|Top|Saal) (?=[A-ZÄÖÜ\d])/g, "$1$2\u00a0");

  // ---------- Tage ----------
  const lies = s => { const [d, t] = s.split("T"), [j, m, g] = d.split("-").map(Number); return { tag: new Date(j, (m || 1) - 1, g || 1, 12), zeit: t ? t.slice(0, 5).replace(/^0/, "") : null }; };
  H.iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  H.datum = s => { const { tag } = lies(s); return `${TAGE[tag.getDay()]}${NB}${tag.getDate()}.${tag.getMonth() + 1}.`; };        // Fr 1.1.
  H.datumJahr = s => { if (/^\d{4}$/.test(s)) return s; const { tag } = lies(s); return `${tag.getDate()}.${tag.getMonth() + 1}.${tag.getFullYear()}`; };   // 1.1.2027
  H.datumLang = s => { const { tag } = lies(s); return `${TAGE_LANG[tag.getDay()]}, ${tag.getDate()}.${NB}${MONATE[tag.getMonth()]}`; };                  // Freitag, 1. Jänner
  H.monat = s => { const { tag } = lies(s); return `${MONATE[tag.getMonth()]} ${tag.getFullYear()}`; };
  H.zeit = s => lies(s).zeit;                                                                                                       // 12:00
  H.termin = s => H.datum(s) + (H.zeit(s) ? `, ${H.zeit(s)}` : "");                                                                  // Fr 1.1., 12:00
  H.tage = s => Math.round((lies(s).tag - lies(H.heute).tag) / 864e5);
  H.abstand = s => { const n = H.tage(s); return n === 0 ? "heute" : n === 1 ? "morgen" : n === -1 ? "gestern" : n > 0 ? `in ${n} Tagen` : `vor ${-n} Tagen`; };
  H.plus = (s, n) => { const { tag } = lies(s); tag.setDate(tag.getDate() + n); return H.iso(tag); };

  // Gesetzliche Feiertage, Karfreitag sowie 24. und 31. Dezember, an denen die Gerichte kaum besetzt sind.
  // Endet eine Frist an so einem Tag, zeigt die App sicherheitshalber den Werktag davor.
  const ostern = j => {
    const a = j % 19, b = Math.floor(j / 100), c = j % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114;
    return `${j}-${String(Math.floor(x / 31)).padStart(2, "0")}-${String((x % 31) + 1).padStart(2, "0")}`;
  };
  const FEST = ["01-01", "01-06", "05-01", "08-15", "10-26", "11-01", "12-08", "12-24", "12-25", "12-26", "12-31"];
  H.frei = s => {
    const t = s.slice(0, 10), w = lies(t).tag.getDay(); if (w === 0 || w === 6 || FEST.includes(t.slice(5))) return true;
    const o = ostern(Number(t.slice(0, 4))); return [-2, 1, 39, 50, 60].some(n => H.plus(o, n) === t);
  };
  H.werktagDavor = s => { let t = s.slice(0, 10); while (H.frei(t)) t = H.plus(t, -1); return t; };

  // ---------- Preisband ----------
  // pos ist 0 (links) bis 1 (rechts). lage sagt, ob ein Wert außerhalb der Skala liegt.
  H.band = o => {
    const p = o.preis, von = p.geringstes, bis = p.schaetzwert, mein = p.hoechstgebot, ganz = von != null && bis != null && bis > von;
    const roh = w => (w - von) / (bis - von), klemm = x => Math.max(0, Math.min(1, x));
    const lage = w => (w == null || !ganz ? "fehlt" : w < von ? "darunter" : w > bis ? "darueber" : "drin");
    const marke = (w, t) => ({ wert: w, text: t, pos: w == null || !ganz ? null : klemm(roh(w)), lage: lage(w) });
    const art = o.anbot ? "anbot" : o.ueberbot ? "ueberbot" : "versteigerung";
    const b = {
      art, ganz, links: { wert: von, text: art === "anbot" ? "Mindestanbot" : "geringstes Gebot" }, rechts: { wert: bis, text: p.basis || "Schätzwert" },
      fest: marke(p.ueberbotsfest, "überbotsfest ab"), mein: marke(mein, "mein Höchstgebot"),
      meistbot: p.meistbot ? marke(p.meistbot, "Zuschlag um") : null, ueberbot: p.ueberbotAb ? marke(p.ueberbotAb, "Überbot ab") : null,
    };
    const setze = (stufe, kurz, satz) => Object.assign(b, { stufe, kurz, satz });
    const unten = art === "ueberbot" ? p.ueberbotAb : von;
    if (mein == null) setze("fehlt", p.fehlt?.kurz || "Miete fehlt", p.fehlt?.satz || "Die Miete fehlt. Ohne sie gibt es kein Höchstgebot.");
    else if (mein <= 0) setze("zuwenig", "rechnet sich nicht", "Bei deinen Werten bleibt kein Betrag zum Bieten.");
    else if (art === "ueberbot") mein >= unten ? setze("fest", "Überbot leistbar", `Dein Höchstgebot reicht für ein Überbot ab ${H.euro(unten)}.`) : setze("zuwenig", "Überbot zu teuer", `Für ein Überbot fehlen ${H.rund(unten - mein)}.`);
    else if (von != null && mein < von) setze("zuwenig", art === "anbot" ? "unter dem Mindestanbot" : "unter geringstem Gebot", `Dein Höchstgebot liegt ${H.rund(von - mein)} unter dem ${art === "anbot" ? "Mindestanbot" : "geringsten Gebot"}.`);
    else if (art === "anbot") setze("fest", "Mindestanbot leistbar", "Dein Höchstgebot reicht für das Mindestanbot.");
    else if (p.ueberbotsfest == null) setze("knapp", "geringstes Gebot leistbar", "Der Schätzwert fehlt. Ob dein Höchstgebot überbotsfest ist, lässt sich nicht sagen.");
    else if (mein >= p.ueberbotsfest) setze("fest", "überbotsfest leistbar", "Dein Höchstgebot erreicht die Marke „überbotsfest“.");
    else setze("knapp", "überbietbar", "Auch mit deinem Höchstgebot kann dich 14 Tage lang jemand überbieten.");
    return b;
  };

  // Was auf der Skala zu zeichnen ist
  H.bandWerte = function (b) {
    const schwelle = b.fest && b.fest.lage !== "fehlt" ? b.fest : null, m = b.mein;
    return {
      schwelle, f: schwelle && schwelle.lage === "drin" ? schwelle.pos : null, schwelleLinks: !!schwelle && schwelle.lage === "darunter",
      voll: !m || m.lage === "fehlt" || m.lage === "darunter" ? 0 : m.lage === "darueber" ? 1 : m.pos,
      punkt: m && m.lage === "drin" ? m.pos : null, rechts: !!m && m.lage === "darueber", links: !!m && m.lage === "darunter",
    };
  };
  // Verschoben: Wechselt nur die Uhrzeit, steht sie dabei
  H.verschoben = o => { const [tag, zeit] = o.terminAlt.split("T"); return "vom " + H.datumJahr(tag) + (zeit && o.termin?.startsWith(tag) ? ", " + H.zeit(o.terminAlt) : ""); };
  // Wert und Zusatz zum Gutachten. Nachgesehen, aber keines am Edikt, ist etwas anderes als noch nicht nachgesehen.
  H.gutachten = o => { const n = o.dokumente.reduce((s, d) => s + d.seiten, 0); return o.dokumente.length ? [H.zahl(n) + NB + (n === 1 ? "Seite" : "Seiten"), o.gelesen ? "gelesen am " + H.datumJahr(o.gelesen.slice(0, 10)) : ""] : o.gelesen ? ["nicht gefunden", "Am Edikt hängt keines."] : ["nicht gelesen", ""]; };
  H.zumEdikt = o => (o.gelesen && !o.dokumente.length ? "Edikt öffnen" : "Edikt mit Gutachten öffnen");
  H.bedingung = o => (o.ueberbot ? `Sicherheit ${H.euro(o.ueberbot.sicherheit)} binnen sieben Tagen nach Aufforderung. Kein Rücktritt, Ordnungsstrafe bis 10.000${NB}€.`
    : o.anbot ? `Mindestens ${H.euro(o.anbot.ab)}, im verschlossenen Kuvert.${o.anbot.oeffnung ? ` Öffnung ${H.termin(o.anbot.oeffnung)}.` : ""}` : "");

  // ---------- Reihenfolge ----------
  // Der nächste Tag, an dem etwas passiert: Überbotsfrist, Anbotsfrist oder Versteigerung.
  H.stichtag = o => (o.ueberbot ? { art: "Überbot bis", datum: o.ueberbot.bis } : o.anbot ? { art: "Anbot bis", datum: o.anbot.bis } : { art: "Versteigerung", datum: o.termin });
  // Zuerst wo „überbotsfest“ leistbar ist, dann wo nur das geringste Gebot passt, dann der Rest. Darin nach Passung, dann nach Stichtag.
  H.STUFEN = [["fest", "Überbotsfest leistbar"], ["knapp", "Nur das geringste Gebot passt"], ["fehlt", "Ohne Höchstgebot"], ["zuwenig", "Rechnet sich nicht"]];
  const PASSUNG = ["gut", "mit Abstrichen", "offen", "schwach"];
  const rang = o => H.STUFEN.findIndex(s => s[0] === o.stufe) * 10 + (o.nachgereiht ? 5 : 0) + PASSUNG.indexOf(o.passung);
  H.sortiert = liste => [...liste].sort((a, b) => rang(a) - rang(b) || (H.stichtag(a).datum || "9").localeCompare(H.stichtag(b).datum || "9") || a.nr - b.nr);
  H.gruppen = liste => H.STUFEN.map(([stufe, titel]) => ({ stufe, titel, objekte: H.sortiert(liste.filter(o => o.stufe === stufe)) })).filter(g => g.objekte.length);
  H.naechster = o => o.ablauf.find(a => !a.erledigt && a.datum) || o.ablauf.find(a => !a.erledigt) || null;
  H.status = [["beobachten", "Beobachten"], ["besichtigen", "Besichtigen"], ["bieten", "Bieten"], ["verworfen", "Verworfen"]];

  // Drei Fassungen: zuletzt gelesen, hier geändert, inzwischen anderswo geändert. Meine Änderung gewinnt, alles andere kommt von dort.
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b), schlicht = x => !!x && typeof x === "object" && !Array.isArray(x);
  H.mische = (alt, mein, dort) => {
    if (gleich(mein, alt)) return dort;
    if (gleich(dort, alt) || !schlicht(mein) || !schlicht(dort)) return mein;
    const aus = {}; for (const k of new Set([...Object.keys(dort), ...Object.keys(mein)])) { const w = H.mische(alt?.[k], mein[k], dort[k]); if (w !== undefined) aus[k] = w; }
    return aus;
  };

  wurzel.HILFE = H;
  if (typeof module !== "undefined" && module.exports) module.exports = H;
})(typeof globalThis !== "undefined" ? globalThis : this);
