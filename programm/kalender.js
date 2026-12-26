// Kalenderdatei aus den Fristen. Reine Rechnung ohne Browser. Neutral heißt: In der Datei steht nur „Termin“ mit Nummer.
(function (wurzel) {
  "use strict";
  const p2 = n => String(n).padStart(2, "0"), ARTEN = ["Besichtigung", "Versteigerung", "Anbot", "Öffnung der Anbote", "Überbot"];
  // Wien: im Winter UTC+1, im Sommer UTC+2, umgestellt wird am letzten Sonntag im März und im Oktober um 1:00 UTC
  const umstellung = (jahr, monat) => { const d = new Date(Date.UTC(jahr, monat, 31, 1)); return d.getTime() - d.getUTCDay() * 864e5; };
  function wienNachUtc(datum, zeit) {
    const [j, m, t] = datum.split("-").map(Number), [h, mi] = zeit.split(":").map(Number), sommer = Date.UTC(j, m - 1, t, h - 2, mi);
    return new Date(sommer >= umstellung(j, 2) && sommer < umstellung(j, 9) ? sommer : sommer + 36e5);
  }
  const stempel = d => `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}T${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}${p2(d.getUTCSeconds())}Z`;
  const tagDanach = datum => { const [j, m, t] = datum.split("-").map(Number), d = new Date(Date.UTC(j, m - 1, t + 1)); return `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}`; };
  const text = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n").replace(/\u00a0/g, " ");
  // Eine Zeile darf höchstens 75 Byte haben. Umbrochen wird zwischen ganzen Zeichen.
  function falten(zeile) {
    const teile = []; let teil = "", laenge = 0;
    for (const z of zeile) { const b = new TextEncoder().encode(z).length; if (laenge + b > (teile.length ? 74 : 75)) { teile.push(teil); teil = ""; laenge = 0; } teil += z; laenge += b; }
    return [...teile, teil].join("\r\n ");
  }
  // fristen: [{nr, datum, zeit, art, …}], beschreibe(f) → {titel, ort, text} oder nichts für neutrale Einträge
  function datei(fristen, { beschreibe = null, jetzt = new Date() } = {}) {
    const z = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Termine//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"], folge = Math.floor((jetzt - Date.UTC(2026, 0, 1)) / 864e5);
    for (const f of fristen) {
      const b = beschreibe ? beschreibe(f) : null, titel = b ? b.titel : `Termin ${f.nr}`;
      z.push("BEGIN:VEVENT", `UID:termin-${f.nr}-${ARTEN.indexOf(f.art) + 1}`, `DTSTAMP:${stempel(jetzt)}`, `SEQUENCE:${folge}`);
      if (f.zeit) { const von = wienNachUtc(f.datum, f.zeit); z.push(`DTSTART:${stempel(von)}`, `DTEND:${stempel(new Date(von.getTime() + 36e5))}`); }
      else z.push(`DTSTART;VALUE=DATE:${f.datum.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${tagDanach(f.datum)}`, "TRANSP:TRANSPARENT");
      z.push(`SUMMARY:${text(titel)}`, "CLASS:PRIVATE"); if (b?.ort) z.push(`LOCATION:${text(b.ort)}`); if (b?.text) z.push(`DESCRIPTION:${text(b.text)}`);
      // Erinnerung 14 und 3 Tage vorher, bei ganzen Tagen um 9 Uhr
      for (const vorher of f.zeit ? ["-P14D", "-P3D"] : ["-P13DT15H", "-P2DT15H"]) z.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(titel)}`, `TRIGGER:${vorher}`, "END:VALARM");
      z.push("END:VEVENT");
    }
    return [...z, "END:VCALENDAR", ""].map(falten).join("\r\n");
  }
  const KALENDER = { datei, wienNachUtc, falten };
  wurzel.KALENDER = KALENDER;
  if (typeof module !== "undefined" && module.exports) module.exports = KALENDER;
})(typeof globalThis !== "undefined" ? globalThis : this);
