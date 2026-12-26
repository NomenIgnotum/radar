// Rechtliche Angaben für ganz Österreich, je mit Fundstelle. Stand 24.12.2026. Schlüssel ist die Landesnummer der Justiz. „bau“ steht nur, wo das Gesetz für Bauland eigene Fristen oder Erklärungen verlangt.
(function (wurzel) {
  "use strict";
  const LAND = { 0: "Wien", 1: "Niederösterreich", 2: "Burgenland", 3: "Oberösterreich", 4: "Salzburg", 5: "Steiermark", 6: "Kärnten", 7: "Tirol", 8: "Vorarlberg" };
  // Richtwerte je m² ab 1.4.2026, § 5 RichtWG, verlautbart von Statistik Austria
  const RICHTWERT = { stand: "1.4.2026", 0: 6.74, 1: 6.92, 2: 6.15, 3: 7.30, 4: 9.31, 5: 9.30, 6: 7.89, 7: 8.22, 8: 10.35 };
  const BEFRISTET = 0.75; // § 16 Abs. 7 MRG: bei Befristung minus 25 %
  // Eigene Zusammenfassung der Landesgesetze (gelesen im RIS). „frei“ steht nie da: Was offen ist, klärt die Grundverkehrsbehörde.
  const GRUNDVERKEHR = {
    0: { frei: "Im Ausländergrunderwerbsgesetz geht es nur um Erwerb durch ausländische Personen. Zu Freizeitwohnsitzen nichts gefunden.", zuschlag: "", quelle: "Wiener Ausländergrunderwerbsgesetz" },
    1: { frei: "Im Grundverkehrsgesetz steht nichts zu Freizeitwohnsitzen. Die Widmung bei der Gemeinde erfragen.", zuschlag: "Braucht der Erwerb eine Genehmigung (vor allem Wiese, Acker, Wald), gilt der Zuschlag erst mit ihr.", quelle: "NÖ GVG 2007 §\u00a030" },
    2: { frei: "In Vorbehaltsgemeinden ist eine schriftliche Erklärung zur Nutzung nötig.", zuschlag: "Der Zuschlag gilt erst mit Genehmigung oder Erklärung.", quelle: "Bgld. GVG 2007 §§\u00a09 und 21" },
    3: { frei: "In Vorbehaltsgebieten ist ein Erwerb als Freizeitwohnsitz unzulässig, außer im Zweitwohnungsgebiet und in weiteren Ausnahmen.", zuschlag: "Der Zuschlag gilt erst mit Genehmigung, Feststellung oder Erklärung.", quelle: "Oö. GVG 1994 §§\u00a07 und 20" },
    4: { frei: "In Beschränkungsgemeinden für Zweitwohnungen muss der Erwerb angezeigt und die Nutzung der Wohnung erklärt werden.", zuschlag: "Der Zuschlag gilt erst mit der nötigen Zustimmung oder Bestätigung.", quelle: "S.GVG 2023 §§\u00a011 bis 18" },
    5: { frei: "In Beschränkungszonen für Zweitwohnsitze ist zu erklären, dass kein Zweitwohnsitz entsteht.", zuschlag: "Der Zuschlag gilt erst mit Genehmigung oder Erklärung.", quelle: "StGVG §§\u00a014, 17 und 34" },
    6: { frei: "Das Grundverkehrsgesetz definiert den Freizeitwohnsitz. Eine Pflicht für EU-Bürger wurde dort nicht gefunden.", zuschlag: "Der Zuschlag gilt erst mit der nötigen Genehmigung.", quelle: "K-GVG 2002 §§\u00a05 und 24" },
    7: { frei: "In Vorbehaltsgemeinden ist zu erklären, dass kein neuer Freizeitwohnsitz entsteht.", bau: "Unbebauter Baugrund muss innerhalb einer gesetzlichen Frist bebaut werden.", zuschlag: "Der Zuschlag gilt erst mit der Entscheidung oder Bestätigung der Grundverkehrsbehörde.", quelle: "TGVG 1996 §§\u00a011, 14a und 19" },
    8: { frei: "Der Erwerb zu Ferienzwecken ist eigens geregelt. Vor dem Bieten bei der Gemeinde fragen.", bau: "Beim Erwerb von unbebautem Baugrund ist zu erklären, dass innerhalb der gesetzlichen Frist gebaut wird.", zuschlag: "Der Zuschlag gilt erst mit Genehmigung oder Erklärung.", quelle: "Vbg. GVG §§\u00a02, 6a und 19" },
  };
  const hoechstmiete = land => Math.floor(RICHTWERT[land] * BEFRISTET * 100) / 100 || null; // Altbau, befristet, je m² und Monat
  const RECHT = { hoechstmiete, LAND, RICHTWERT, BEFRISTET, GRUNDVERKEHR, UEBERBOTSFEST: 0.75, UEBERBOT: 1.25, NEBENKOSTEN: 0.046 };
  wurzel.RECHT = RECHT;
  if (typeof module !== "undefined" && module.exports) module.exports = RECHT;
})(typeof globalThis !== "undefined" ? globalThis : this);
