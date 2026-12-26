// Einfaches Ertragswertverfahren für eine Wohnung: Reinertrag mal Vervielfältiger über die Restnutzungsdauer.
// Bis zum Ende einer Befristung zählt die derzeitige Miete, danach die Marktmiete. Der Restwert des Grundanteils bleibt weg, das Ergebnis ist eher vorsichtig.
(function (wurzel) {
  "use strict";
  const node = typeof require !== "undefined" && typeof module !== "undefined";
  const H = wurzel.HILFE || (node ? require("./hilfe.js") : null), NB = "\u00a0";
  // Allgemeine Annahmen, solange nichts anderes eingetragen ist. Die Einstellungen zeigen sie an.
  const ANNAHMEN = { zins: 0.025, kosten: 0.2, dauer: 80, rest: 45 };
  const GRENZEN = { miete: [0.5, 100], jetzt: [0, 50000] }; // €/m² und € im Monat
  const FREI = ["bestandsfrei", "leer", "keinmiet", "eigen"];

  // Rentenbarwertfaktor
  const faktor = (zins, jahre) => (jahre <= 0 ? 0 : zins > 0 ? (1 - (1 + zins) ** -jahre) / zins : jahre);
  const jahre = (von, bis) => Math.max(0, (Date.parse(bis) - Date.parse(von)) / 864e5 / 365.25);
  // monat: Marktmiete im Monat, jetzt: Miete bis zum Ende der Befristung, warten: Jahre bis dahin
  function rechne({ monat, jetzt = 0, warten = 0, rest, zins, kosten }) {
    const w = Math.min(warten, rest), ganz = faktor(zins, rest), bald = faktor(zins, w), rein = m => m * 12 * (1 - kosten);
    return rein(jetzt) * bald + rein(monat) * (ganz - bald);
  }

  // Alles, was die Objektseite braucht. eigen: was beim Objekt eingetragen ist, vorgabe: {wert, text}, grenze: höchste Miete im Altbau.
  function von(o, { eigen = {}, annahmen = {}, vorgabe = null, grenze = null, heute }) {
    if (o.art !== "wohnung" || o.zweck !== "vermieten" || o.anteil) return null;
    const a = { ...ANNAHMEN, ...Object.fromEntries(Object.entries(annahmen).filter(([, w]) => w != null && w !== "")) }, n = o.fakten.nutzung, klar = n?.st === "gefunden", frei = klar && FREI.includes(n.art), ewig = klar && n.art === "unbefristet";
    const tag = (o.termin || o.anbot?.bis || o.ueberbot?.bis || heute).slice(0, 10), bisVorgabe = n?.art === "befristet" && n.bis ? n.bis : null, bis = eigen.bis || bisVorgabe, mz = o.fakten.mietzins, jetztVorgabe = typeof mz?.w === "number" ? mz.w : null, jetzt = eigen.jetzt ?? jetztVorgabe;
    const immer = ewig && !eigen.bis, warten = bis ? jahre(tag, bis) : 0, spaeter = warten > 0, baujahr = o.fakten.baubewilligung?.jahr || o.fakten.baujahr?.jahr;
    const rest = baujahr ? Math.min(a.dauer, Math.max(a.rest, a.dauer - (Number(tag.slice(0, 4)) - baujahr))) : a.rest, miete = eigen.miete ?? vorgabe?.wert ?? null;
    const r = { eigen, vorgabe, miete, bisVorgabe, jetztVorgabe, fragBis: !frei, fragJetzt: spaeter || immer, wert: null, hinweise: [] }, fehlt = s => ({ ...r, fehlt: s });
    if (!o.wfl) return fehlt("Die Wohnfläche wurde nicht gefunden. Ohne sie gibt es keinen Ertragswert.");
    if (immer && !(jetzt > 0)) return fehlt("Die Wohnung ist unbefristet vermietet. Trag die derzeitige Miete ein oder das Datum, ab dem sie frei ist.");
    if (!immer && !(miete > 0)) return fehlt("Trag eine Marktmiete ein, dann steht hier der Ertragswert.");
    const monat = (miete || 0) * o.wfl, wert = rechne({ monat, jetzt: jetzt || 0, warten: immer ? rest : warten, rest, zins: a.zins, kosten: a.kosten });
    const ansatz = `Davon ${H.prozent(a.kosten, 1)} Kosten ab, mit ${H.prozent(a.zins, 2)} auf ${H.zahl(rest)}${NB}Jahre kapitalisiert.`;
    const verlauf = immer ? `${H.rund(jetzt)} im Monat, unbefristet.` : spaeter ? `Bis ${H.datumJahr(bis)} ${H.rund(jetzt || 0)} im Monat, danach ${H.rund(monat)}.` : `${H.rund(monat)} im Monat, ab sofort.`;
    if (!immer && spaeter && jetzt == null) r.hinweise.push("Die Miete bis dahin fehlt. Bis du sie einträgst, zählt sie mit 0" + NB + "€.");
    if (!bis && !frei && !immer) r.hinweise.push(n && ["befristet", "vermietet"].includes(n.art) ? "Die Wohnung ist vermietet, das Ende wurde nicht gefunden. Gerechnet ist ab sofort." : "Ob die Wohnung frei ist, ist nicht geklärt. Gerechnet ist ab sofort.");
    if (!immer && grenze && miete > grenze + 0.001) r.hinweise.push(`Altbau: Voraussichtlich gilt der Richtwert, befristet höchstens ${H.euro(grenze)}/m². Diese Miete liegt darüber.`);
    return { ...r, wert: Math.round(wert / 1000) * 1000, genau: wert, monat, rest, bis: spaeter ? bis : null, satz: `${verlauf} ${ansatz}` };
  }

  const R = { ANNAHMEN, GRENZEN, faktor, rechne, von };
  wurzel.ERTRAGSWERT = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})(typeof globalThis !== "undefined" ? globalThis : this);
