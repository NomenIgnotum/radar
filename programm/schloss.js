// Verschlüsseln und entschlüsseln: AES-GCM mit 256 Bit, der Schlüssel kommt über PBKDF2 aus der Passphrase. Gegenstück zu abruf/tresor.py.
(function (wurzel) {
  "use strict";
  const VERSION = 1, RUNDEN = 1000000, MINDESTRUNDEN = 600000, KLEINSTE = 64 * 1024;
  const text = new TextEncoder(), GCM = "AES-GCM";
  class FalschePassphrase extends Error {}
  class Beschaedigt extends Error {}
  class Fehlt extends Error {}

  const bytes = b64 => Uint8Array.from(atob(b64), z => z.charCodeAt(0));
  const base64 = b => { let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
  const zusatz = name => text.encode(`radar/${name}/${VERSION}`);
  const normal = p => p.normalize("NFKC").trim().split(/\s+/).join(" ").toLowerCase();
  const strom = (b, art) => new Response(new Blob([b]).stream().pipeThrough(art)).arrayBuffer();
  const zufall = n => crypto.getRandomValues(new Uint8Array(n));

  // Auf Zweierpotenz auffüllen: Die Dateigröße verrät fast nichts über den Inhalt.
  async function packen(klar) {
    const klein = new Uint8Array(await strom(klar, new CompressionStream("gzip")));
    let g = KLEINSTE; while (g < klein.length + 4) g *= 2;
    const voll = new Uint8Array(g); new DataView(voll.buffer).setUint32(0, klein.length); voll.set(klein, 4);
    return voll;
  }
  const auspacken = async roh => { const n = new DataView(roh).getUint32(0); return new Uint8Array(await strom(new Uint8Array(roh, 4, n), new DecompressionStream("gzip"))); };
  const verschluesseln = async (schluessel, name, klar) => { const iv = zufall(12); return { v: VERSION, iv: base64(iv), d: base64(new Uint8Array(await crypto.subtle.encrypt({ name: GCM, iv, additionalData: zusatz(name) }, schluessel, klar))) }; };
  const entschluesselnRoh = (schluessel, name, iv, d) => crypto.subtle.decrypt({ name: GCM, iv, additionalData: zusatz(name) }, schluessel, d);
  const entschluesseln = (schluessel, name, k) => entschluesselnRoh(schluessel, name, bytes(k.iv), bytes(k.d));
  // Ganze Inhalte hin und zurück
  const zu = async (schluessel, name, inhalt) => verschluesseln(schluessel, name, await packen(text.encode(JSON.stringify(inhalt))));
  const auf = async (schluessel, name, k) => JSON.parse(new TextDecoder().decode(await auspacken(await entschluesseln(schluessel, name, k))));
  async function ableiten(passphrase, salz, runden, zweck) {
    const roh = await crypto.subtle.importKey("raw", text.encode(normal(passphrase)), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salz, iterations: runden }, roh, { name: GCM, length: 256 }, false, [zweck]);
  }
  const alsText = (name, kiste) => `(self.RADAR=self.RADAR||{})["${name}"]=${JSON.stringify(kiste)};\n`;
  const ausText = (name, t) => { const m = /^\(self\.RADAR=self\.RADAR\|\|\{\}\)\["([a-z0-9-]+)"\]=(\{.*\});\s*$/s.exec(t); if (!m || m[1] !== name) throw new Beschaedigt(name); try { return JSON.parse(m[2]); } catch { throw new Beschaedigt(name); } };

  const S = { VERSION, RUNDEN, MINDESTRUNDEN, FalschePassphrase, Beschaedigt, Fehlt, text, bytes, base64, zufall, packen, auspacken, verschluesseln, entschluesseln, entschluesselnRoh, zu, auf, ableiten, alsText, ausText };
  wurzel.SCHLOSS = S;
  if (typeof module !== "undefined" && module.exports) module.exports = S;
})(typeof globalThis !== "undefined" ? globalThis : this);
