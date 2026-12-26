// Einfaches Ertragswertverfahren für eine Wohnung: Reinertrag mal Vervielfältiger über die Restnutzungsdauer.
// Bis zum Ende einer Befristung zählt die derzeitige Miete, danach die Marktmiete. Der Restwert des Grundanteils bleibt weg, das Ergebnis ist eher vorsichtig.
(function (wurzel) {
  "use strict";
  const node = typeof require !== "undefined" && typeof module !== "undefined";
  const H = wurzel.HILFE || (node ? require("./hilfe.js") : null), NB = "\u00a0";
  // Allgemeine Annahmen, solange nichts anderes eingetragen ist. Die Einstellungen zeigen sie an.
  // kosten: Anteil der Miete, darin ein Zehntel der Miete für Instandhaltung, mindestens aber „erhalt“ je m² und Monat.
  const ANNAHMEN = { zins: 0.045, kosten: 0.2, erhalt: 1.12, alt: 90, neu: 70, rest: 40 }, ERHALTANTEIL = 0.1, ALTBAU_VOR = 1945;
  const GRENZEN = { miete: [0.5, 100], jetzt: [0, 50000], zins: [0.1, 15] }; // €/m², € im Monat, Prozent
  const FREI = ["bestandsfrei", "leer", "keinmiet", "eigen"], VERMIETET = ["befristet", "unbefristet", "vermietet"];

  // Rentenbarwertfaktor
  const faktor = (zins, jahre) => (jahre <= 0 ? 0 : zins > 0 ? (1 - (1 + zins) ** -jahre) / zins : jahre);
  const jahre = (von, bis) => Math.max(0, (Date.parse(bis) - Date.parse(von)) / 864e5 / 365.25);
  // Was von einer Monatsmiete nach den Kosten bleibt. mindest: Instandhaltung im Monat, die auf jeden Fall anfällt.
  const netto = (m, kosten, mindest = 0) => m * (1 - kosten) - Math.max(0, mindest - m * ERHALTANTEIL);
  // monat: Marktmiete im Monat, jetzt: Miete bis zum Ende der Befristung (null: unbekannt, zählt mit 0), warten: Jahre bis dahin
  function rechne({ monat, jetzt = null, warten = 0, rest, zins, kosten, mindest = 0 }) {
    const w = Math.min(warten, rest), ganz = faktor(zins, rest), bald = faktor(zins, w), rein = m => 12 * netto(m, kosten, mindest);
    return (jetzt == null ? 0 : rein(jetzt) * bald) + (ganz > bald ? rein(monat) * (ganz - bald) : 0);
  }

  // Alles, was die Objektseite braucht. eigen: was beim Objekt eingetragen ist, vorgabe und zins: {wert, text}, grenze: höchste Miete im Altbau.
  function von(o, { eigen = {}, annahmen = {}, vorgabe = null, zins = null, grenze = null, heute }) {
    if (o.art !== "wohnung" || o.zweck !== "vermieten" || o.anteil) return null;
    const a = { ...ANNAHMEN, ...Object.fromEntries(Object.entries(annahmen).filter(([, w]) => w != null && w !== "")) }, n = o.fakten.nutzung, klar = n?.st === "gefunden", frei = klar && FREI.includes(n.art), ewig = klar && n.art === "unbefristet";
    // Bei vermieteten Wohnungen geht der Rohertrag aus der Berechnung im Gutachten vor: Er ist sicher netto.
    const tag = (o.termin || o.anbot?.bis || o.ueberbot?.bis || heute).slice(0, 10), bisVorgabe = n?.art === "befristet" && n.bis ? n.bis : null, bis = eigen.bis || bisVorgabe, mz = o.fakten.mietzins, vermietet = klar && VERMIETET.includes(n.art), roh12 = vermietet && o.fakten.bewertung?.teile.find(x => x.k === "rohertrag"), jetztVorgabe = roh12 ? Math.round(roh12.w / 12 * 100) / 100 : typeof mz?.w === "number" ? mz.w : null, jetzt = eigen.jetzt ?? jetztVorgabe;
    const immer = ewig && !eigen.bis, warten = bis ? jahre(tag, bis) : 0, spaeter = warten > 0, baujahr = o.fakten.baubewilligung?.jahr || o.fakten.baujahr?.jahr;
    const dauer = baujahr < ALTBAU_VOR ? a.alt : a.neu, rest = baujahr ? Math.max(a.rest, Math.min(dauer, dauer - (Number(tag.slice(0, 4)) - baujahr))) : a.rest, zinsVorgabe = zins || { wert: a.zins, text: "" }, satz = eigen.zins ?? zinsVorgabe.wert, mindest = a.erhalt * (o.wfl || 0), miete = eigen.miete ?? vorgabe?.wert ?? null;
    const r = { eigen, vorgabe, miete, zins: satz, zinsVorgabe, bisVorgabe, jetztVorgabe, jetztQuelle: roh12 || mz, fragBis: !frei, fragJetzt: spaeter || immer, wert: null, hinweise: [] }, fehlt = s => ({ ...r, fehlt: s });
    if (!o.wfl) return fehlt("Die Wohnfläche wurde nicht gefunden. Ohne sie gibt es keinen Ertragswert.");
    if (immer && !(jetzt > 0)) return fehlt("Die Wohnung ist unbefristet vermietet. Trag die derzeitige Miete ein oder das Datum, ab dem sie frei ist.");
    if (!immer && !(miete > 0)) return fehlt("Trag eine Marktmiete ein, dann steht hier der Ertragswert.");
    const monat = (miete || 0) * o.wfl, roh = rechne({ monat, jetzt, warten: immer ? rest : warten, rest, zins: satz, kosten: a.kosten, mindest }), wert = Math.max(0, roh);
    const basis = immer ? jetzt : monat, anteil = 1 - netto(basis, a.kosten, mindest) / basis, mehr = anteil > a.kosten + 0.0005;
    const ansatz = `Davon ${H.prozent(anteil, 1)} Kosten ab${mehr ? `, weil die Instandhaltung mit mindestens ${H.euro(a.erhalt)}/m² zählt` : ""}. Mit ${H.prozent(satz, 2)} auf ${H.zahl(rest)}${NB}Jahre Restnutzungsdauer kapitalisiert.`;
    const verlauf = immer ? `${H.rund(jetzt)} im Monat, unbefristet.` : spaeter ? `Bis ${H.datumJahr(bis)} ${H.rund(jetzt || 0)} im Monat, danach ${H.rund(monat)}.` : `${H.rund(monat)} im Monat, ab sofort.`;
    if (!immer && spaeter && jetzt == null) r.hinweise.push("Die Miete bis dahin fehlt. Bis du sie einträgst, zählt sie mit 0" + NB + "€.");
    if (roh <= 0) r.hinweise.push("Die Miete deckt die laufenden Kosten nicht. Ein Ertragswert ergibt sich so nicht.");
    if (!bis && !frei && !immer) r.hinweise.push(n?.art === "unbefristet" ? "Vielleicht ist die Wohnung unbefristet vermietet. Dann trag oben statt der Marktmiete die derzeitige Miete je m² ein. Gerechnet ist ab sofort." : n && ["befristet", "vermietet"].includes(n.art) ? "Die Wohnung ist vermietet, das Ende wurde nicht gefunden. Gerechnet ist ab sofort." : "Ob die Wohnung frei ist, ist nicht geklärt. Gerechnet ist ab sofort.");
    if (!immer && grenze && miete > grenze + 0.001) r.hinweise.push(`Altbau: Voraussichtlich gilt der Richtwert, befristet höchstens ${H.euro(grenze)}/m². Diese Miete liegt darüber.`);
    return { ...r, wert: Math.round(wert / 1000) * 1000, genau: wert, monat, rest, bis: spaeter ? bis : null, satz: `${verlauf} ${ansatz}` };
  }

  const R = { ANNAHMEN, GRENZEN, faktor, netto, rechne, von };
  wurzel.ERTRAGSWERT = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})(typeof globalThis !== "undefined" ? globalThis : this);
