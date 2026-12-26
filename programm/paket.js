// Das Paket: eine einzige verschlüsselte Datei für den Weg zwischen PC und iPhone.
// Lesbar ist darin nur die Kennung am Anfang. Auch Namen und Zahl der Teile stehen verschlüsselt im Verzeichnis.
//   0 Kennung (8) · 8 Runden (4) · 12 Salz (16) · 28 Zufall (12) · 40 Datenschlüssel (48) · 88 Zufall (12) · 100 Länge (4) · 104 Verzeichnis · Teile
(function (wurzel) {
  "use strict";
  const node = typeof require !== "undefined" && typeof module !== "undefined";
  const hol = (name, datei) => wurzel[name] || (node ? require(datei) : null);
  const C = hol("SCHLOSS", "./schloss.js"), H = hol("HILFE", "./hilfe.js");
  const KENNUNG = C.text.encode("PAKET-01"), KOPF = 104, GROESSTES = 16 * 1024 * 1024;

  // ---------- Datei bauen ----------
  // teile: [{name, iv, d}], schon mit dem Datenschlüssel verschlüsselt. kiste: der mit der Passphrase verschlossene Datenschlüssel, null bei Änderungen vom iPhone.
  async function baue(schluessel, kiste, teile) {
    const kopf = new Uint8Array(KOPF), sicht = new DataView(kopf.buffer), stuecke = []; let ab = 0;
    kopf.set(KENNUNG); if (kiste) { sicht.setUint32(8, kiste.runden); kopf.set(C.bytes(kiste.salz), 12); kopf.set(C.bytes(kiste.iv), 28); kopf.set(C.bytes(kiste.d), 40); }
    const liste = teile.map(x => { const b = C.bytes(x.d), z = [x.name, ab, b.length, x.iv]; ab += b.length; stuecke.push(b); return z; });
    const v = await C.verschluesseln(schluessel, "verzeichnis", await C.packen(C.text.encode(JSON.stringify({ teile: liste })))), d = C.bytes(v.d);
    kopf.set(C.bytes(v.iv), 88); sicht.setUint32(100, d.length);
    return new Blob([kopf, d, ...stuecke], { type: "application/octet-stream" });
  }

  // ---------- Datei lesen ----------
  const teil = async (datei, ab, laenge) => new Uint8Array(await datei.slice(ab, ab + laenge).arrayBuffer());
  // Prüft nur die Form. Ob der Inhalt stimmt, zeigt erst das Entschlüsseln.
  async function lies(datei) {
    if (datei.size < KOPF) throw new C.Beschaedigt("paket");
    const kopf = await teil(datei, 0, KOPF), sicht = new DataView(kopf.buffer), n = sicht.getUint32(100), runden = sicht.getUint32(8);
    if (KENNUNG.some((x, i) => kopf[i] !== x) || n < 64 * 1024 || n > GROESSTES || datei.size < KOPF + n || (runden && runden < C.MINDESTRUNDEN) || runden > 1e7) throw new C.Beschaedigt("paket");
    const von = (a, b) => C.base64(kopf.subarray(a, b));
    return { runden, salz: von(12, 28), schluessel: { iv: von(28, 40), d: von(40, 88) }, verzeichnis: { iv: von(88, 100), d: C.base64(await teil(datei, KOPF, n)) }, anfang: KOPF + n, groesse: datei.size };
  }
  // Öffnet den Datenschlüssel mit der Passphrase. Er lässt sich danach nur benutzen, nicht auslesen.
  async function schluesselVon(kopf, passphrase) {
    if (!kopf.runden) throw new C.Beschaedigt("paket"); let roh;
    try { roh = await C.entschluesseln(await C.ableiten(passphrase, C.bytes(kopf.salz), kopf.runden, "decrypt"), "schluessel", kopf.schluessel); } catch { throw new C.FalschePassphrase(); }
    const k = await crypto.subtle.importKey("raw", roh, "AES-GCM", false, ["encrypt", "decrypt"]); new Uint8Array(roh).fill(0); return k;
  }
  async function verzeichnis(kopf, schluessel) {
    let v; try { v = JSON.parse(new TextDecoder().decode(await C.auspacken(await C.entschluesseln(schluessel, "verzeichnis", kopf.verzeichnis)))); } catch { throw new C.Beschaedigt("verzeichnis"); }
    if (v.teile.some(([, ab, n]) => kopf.anfang + ab + n > kopf.groesse)) throw new C.Beschaedigt("paket"); // beim Kopieren abgerissen
    return v.teile.map(([name, ab, laenge, iv]) => ({ name, ab: kopf.anfang + ab, laenge, iv }));
  }
  const roh = (datei, t) => teil(datei, t.ab, t.laenge);

  // ---------- Notizen zusammenführen ----------
  // alt: gemeinsamer Stand, mein: hier geändert, dort: anderswo geändert. Zwei verschiedene Texte zum selben Objekt bleiben beide stehen.
  function mischeNotizen(alt, mein, dort) {
    const aus = H.mische(alt, mein, dort) || {};
    for (const [id, m] of Object.entries(mein.objekte || {})) {
      const a = alt?.objekte?.[id]?.notiz || "", x = m.notiz || "", y = dort.objekte?.[id]?.notiz || "";
      if (x && y && x !== a && y !== a && x !== y) aus.objekte[id].notiz = y.includes(x) ? y : x.includes(y) ? x : `${y}\n\n${x}`;
    }
    return aus;
  }

  const R = { baue, lies, schluesselVon, verzeichnis, roh, mischeNotizen };
  wurzel.PAKET = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})(typeof globalThis !== "undefined" ? globalThis : this);
