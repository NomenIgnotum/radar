// Marktmieten je Bezirk: dieselben Felder am PC und am iPhone.
// Hinterlegte Werte stehen in den Einstellungen und kommen vom PC. Was du änderst, steht bei den Notizen, denn nur die kommen vom iPhone zurück.
(function () {
  "use strict";
  const B = window.BAU, H = window.HILFE, Z = window.ZEICHEN, K = window.KARTE, REGELN = window.REGELN, [VON, BIS] = window.ERTRAGSWERT.GRENZEN.miete;
  const { S, t, gruppe } = B, BEZIRKE = [...K.wien.bezirke].sort((a, b) => a.nr - b.nr);
  const istWien = k => k.startsWith("90001"), wienName = n => `Wien ${n}., ${B.kurzname(BEZIRKE.find(b => b.nr === n))}`;
  const name = k => (k.startsWith("90001-") ? wienName(Number(k.slice(6))) : k === "90001" ? "Wien, alle Bezirke" : REGELN.ortsname(k));
  const werte = () => REGELN.mietenVon(S.einst, S.notizen), zeige = w => (w > 0 ? H.knapp(w, 2) : "");
  // Orte außerhalb von Wien, auch solche, bei denen noch kein Wert steht
  const andere = () => [...new Set([...Object.keys(S.einst.mieten), ...Object.keys(S.notizen.mieten || {})])].filter(k => !istWien(k)).sort((a, b) => name(a).localeCompare(name(b), "de"));

  function zeile(k, { zusatz = "", platz = "fehlt", weg = "" } = {}) {
    return `<li class="eingabe"><label for="mi-${k}"><span class="ei-name">${t(name(k))}${zusatz ? `<small>${zusatz}</small>` : ""}</span></label><span class="ei-feld"><input id="mi-${k}" type="text" inputmode="decimal" maxlength="14" data-miete="${k}" value="${zeige(werte()[k])}" placeholder="${platz}" aria-describedby="mi-${k}f" spellcheck="false" writingsuggestions="false" autocomplete="off" autocorrect="off" autocapitalize="off" data-ms-editor="false"><span class="ei-einheit">€/m²</span>${weg}</span><p class="ei-fehler" id="mi-${k}f" role="alert" hidden></p></li>`;
  }
  const wien = (zusatz = () => "", danach = "") => { const stadt = zeige(werte()["90001"]) || "offen"; return gruppe("Wien", `<ul class="zellen">${BEZIRKE.map(b => zeile(`90001-${b.nr}`, { zusatz: zusatz(`90001-${b.nr}`), platz: stadt })).join("")}${zeile("90001", { zusatz: "gilt, wo kein eigener Wert steht", platz: "offen" })}</ul>${danach}`); };

  // Ein Feld wurde verlassen. Ungültiges wird erklärt und nicht übernommen. Ein leeres Feld holt den hinterlegten Wert zurück.
  function uebernimm(f) {
    const k = f.dataset.miete, w = H.zahlAus(f.value), da = S.einst.mieten[k], satz = document.getElementById(`${f.id}f`);
    const fehler = Number.isNaN(w) ? "Das ist keine Zahl. Beispiel: 14,50" : w != null && (w < VON || w > BIS) ? `Erlaubt sind ${H.knapp(VON, 1)} bis ${H.zahl(BIS)}.` : "";
    satz.innerHTML = fehler ? `${Z("ungeklaert")}<span>${fehler}</span>` : ""; satz.hidden = !fehler; if (fehler) return f.setAttribute("aria-invalid", "true"); f.removeAttribute("aria-invalid");
    const neu = w == null || w === da ? null : w;
    if ((S.notizen.mieten?.[k] ?? null) !== neu) window.APP.aendern("notizen", n => { const m = { ...n.mieten }; if (neu == null) delete m[k]; else m[k] = neu; n.mieten = m; });
    f.value = zeige(werte()[k]);
  }

  window.MIETEN = { name, wienName, istWien, werte, andere, zeile, wien, uebernimm };
})();
