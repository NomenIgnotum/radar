// Große Karte: verschieben, vergrößern, Bündel mit Zahl. Gerechnet wird in den Einheiten von karte.js, eine Einheit sind rund 0,57 km.
(function () {
  "use strict";
  const B = window.BAU, K = window.KARTE, H = window.HILFE, Z = window.ZEICHEN, { S, NB, t, $, $$, RUHIG, BREIT, treffen } = B;
  const GROESST = 40, EINZELN = 12; // Pixel je Einheit: größte Vergrößerung, und ab wann es keine Bündel mehr gibt
  const [, , LB, LH] = K.viewBox.split(" ").map(Number), grob = matchMedia("(pointer: coarse)");
  const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
  const blick = { schluessel: "", m: 0, x: LB / 2, y: LH / 2, frei: false }; // was gerade zu sehen ist
  let el = null, r = null, bild = null, marken = [], lauf = 0, zusatz = "";

  // ---------- Orte ----------
  const ort = o => { if (!o._karte) o._karte = K.punkt(o.lage.lat, o.lage.lon); return o._karte; };
  const mitLage = () => window.ANSICHTEN.nahe().filter(o => o.lage);
  // Ein gewähltes Objekt steht auch dann auf der Karte, wenn es weiter entfernt ist oder nicht zum Suchprofil gehört
  const dazu = liste => { const o = BREIT.matches && S.jetzt.objekt && [...S.D.objekte, ...S.D.weit].find(o => o.id === S.jetzt.objekt); return o && o.lage && !liste.includes(o) ? o : null; };
  function masse() {
    const c = getComputedStyle(el), p = k => parseFloat(c[k]) || 0;
    r = { b: el.clientWidth, h: el.clientHeight, oben: p("paddingTop"), rechts: p("paddingRight"), unten: p("paddingBottom"), links: p("paddingLeft"), schrift: c.getPropertyValue("--karte-schrift").trim(), klein: c.getPropertyValue("--karte-klein").trim() };
    r.mx = r.links + (r.b - r.links - r.rechts) / 2; r.my = r.oben + (r.h - r.oben - r.unten) / 2;
    r.kleinst = Math.min((r.b - r.links - r.rechts) / LB, (r.h - r.oben - r.unten) / LH) * 0.96;
  }
  // Ausschnitt, in dem alle Punkte liegen. Ein einzelner Punkt behält seine Umgebung.
  function passend(punkte, hoechstens = 7) {
    if (!punkte.length) return { m: r.kleinst, x: LB / 2, y: LH / 2 };
    const x = punkte.map(p => p.x), y = punkte.map(p => p.y), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), luft = 34;
    const m = klemm(Math.min((r.b - r.links - r.rechts - 2 * luft) / Math.max(x1 - x0, 0.01), (r.h - r.oben - r.unten - 2 * luft) / Math.max(y1 - y0, 0.01)), r.kleinst, hoechstens);
    // Neben Österreich ist die Karte leer: Der Ausschnitt rückt so weit ins Land, wie es geht. Die Punkte bleiben dabei immer im Bild.
    const land = (mitte, halb, ganz) => (2 * halb >= ganz ? ganz / 2 : klemm(mitte, halb, ganz - halb));
    return { m, x: land((x0 + x1) / 2, (r.b - r.links - r.rechts) / 2 / m, LB), y: land((y0 + y1) / 2, (r.h - r.oben - r.unten) / 2 / m, LH) };
  }

  // ---------- Bündel und Abstand ----------
  function buendle(punkte, abstand) { // immer die zwei nächsten zusammenlegen, bis alle weit genug auseinander sind
    const b = punkte.map(p => ({ x: p.x, y: p.y, liste: [p] }));
    for (;;) {
      let nah = abstand, paar = null;
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const d = Math.hypot(b[i].x - b[j].x, b[i].y - b[j].y); if (d < nah) { nah = d; paar = [i, j]; } }
      if (!paar) return b;
      const [i, j] = paar, n = b[i].liste.length, k = b[j].liste.length;
      b[i] = { x: (b[i].x * n + b[j].x * k) / (n + k), y: (b[i].y * n + b[j].y * k) / (n + k), liste: [...b[i].liste, ...b[j].liste] }; b.splice(j, 1);
    }
  }
  function entzerre(liste, soll) { // schiebt, bis sich nichts mehr berührt
    for (let i = 0; i < 60; i++) liste.forEach((a, k) => liste.forEach((b, n) => {
      if (a === b) return;
      const dx = a.x - b.x || (k < n ? -0.5 : 0.5), dy = a.y - b.y || (k < n ? -0.3 : 0.3), d = Math.hypot(dx, dy);
      if (d < soll) { a.x += (dx / d) * (soll - d) * 0.5; a.y += (dy / d) * (soll - d) * 0.5; }
    }));
  }

  // ---------- Zeichnen ----------
  function geruest() {
    const W = "translate(866.313 134.014) scale(0.130928 0.130940)"; // Wiens Bezirke liegen in eigenen Einheiten vor
    el.innerHTML = `<svg class="k-svg" aria-hidden="true"><g class="k-welt"><g class="k-flaechen">${K.bezirke.map(b => `<use href="#b-${b.nr}"/>`).join("")}</g><g class="k-flaechen k-wien" transform="${W}">${K.wien.bezirke.map(b => `<use href="#w-${b.nr}"/>`).join("")}</g>
      <g class="k-raender">${K.laender.map(l => `<use href="#l-${l.nr}"/>`).join("")}</g></g><g class="k-schrift"></g></svg><div class="k-nadeln"></div>
      <div class="k-knoepfe glas" role="group" aria-label="Kartenausschnitt">${[["naeher", "Vergrößern", "groesser"], ["weiter", "Verkleinern", "kleiner"], ["alle", "Alle Treffer zeigen", "alles"]].map(([w, n, z]) => `<button type="button" data-tu="karte" data-wert="${w}" aria-label="${n}" title="${n}">${Z(z)}</button>`).join("")}</div><p class="karte-quelle"></p>`;
    el.tabIndex = 0; el.setAttribute("role", "group"); bild = { welt: $(".k-welt", el), wien: $(".k-wien", el), schrift: $(".k-schrift", el), nadeln: $(".k-nadeln", el), quelle: $(".karte-quelle", el) };
    bediene(el);
  }
  const ox = () => r.mx - blick.x * blick.m, oy = () => r.my - blick.y * blick.m;
  // Name am Bündel: nur, wenn er für alle darin stimmt
  function gemeinsam(liste) {
    const gleich = f => { const w = f(liste[0]); return w && liste.every(o => f(o) === w) ? w : ""; };
    return gleich(o => (B.inWien(o) ? "Wien" : "")) && !gleich(o => o.lage.wien) ? "Wien" : gleich(o => B.ortsname(o)) || gleich(o => { const b = B.bezirkVon(o); return b ? B.kurzname(b) : ""; });
  }
  const besteStufe = liste => ["fest", "knapp", "fehlt", "zuwenig"].find(s => liste.some(o => o.stufe === s));
  function male() {
    if (!el || !r) return;
    const { m } = blick, x0 = ox(), y0 = oy(), liste = mitLage(), extra = dazu(liste), gross = grob.matches || !BREIT.matches, n = gross ? 30 : r.b < 560 ? 24 : 28, abstand = gross ? 46 : n + 5;
    bild.welt.setAttribute("transform", `translate(${x0.toFixed(2)} ${y0.toFixed(2)}) scale(${m.toFixed(4)})`); bild.wien.style.display = m > 2.2 ? "" : "none";
    bild.nadeln.style.translate = bild.schrift.style.translate = "";
    const punkt = o => { const p = ort(o), x = x0 + p.x * m, y = y0 + p.y * m; return { o, x, y, x0: x, y0: y }; }, punkte = liste.map(punkt); zusatz = extra ? extra.id : "";
    if (m >= EINZELN) { if (extra) punkte.push(punkt(extra)); entzerre(punkte, abstand); marken = punkte.map(p => ({ ...p, liste: [p.o] })); }
    else marken = buendle(punkte, abstand).map(b => ({ x: b.x, y: b.y, x0: b.x, y0: b.y, liste: b.liste.map(p => p.o), o: b.liste.length === 1 ? b.liste[0].o : null })).concat(extra ? [{ ...punkt(extra), liste: [extra] }] : []);
    const sichtbar = marken.filter(p => p.x > -60 && p.x < r.b + 60 && p.y > -60 && p.y < r.h + 60);
    sichtbar.forEach(p => { p.r = p.o ? n / 2 : (p.liste.length > 9 ? 1.32 : 1.18) * n / 2; });

    // Beschriftung auf der ersten freien Seite. Ohne Platz erscheint sie beim Auswählen.
    B.leinwand.font = r.schrift;
    const nadeln = sichtbar.map(p => ({ x: p.x - p.r - 2, y: p.y - p.r - 2, b: 2 * p.r + 4, h: 2 * p.r + 4 })), knoepfe = $(".k-knoepfe", el), k = { x: knoepfe.offsetLeft - 4, y: knoepfe.offsetTop - 4, b: knoepfe.offsetWidth + 8, h: knoepfe.offsetHeight + 8 };
    const belegt = [...nadeln, k], drin = q => q.x > 5 && q.y > r.oben - 4 && q.x + q.b < r.b - 5 && q.y + q.h < r.h - Math.max(r.unten - 10, 18), frei = q => drin(q) && !belegt.some(z => treffen(q, z));
    const linien = [], teile = sichtbar.map((p, i) => {
      const schild = p.o ? (m >= EINZELN ? p.o.adresse.split(/[,;]/)[0] : B.ortsname(p.o)) : gemeinsam(p.liste), w = schild ? B.leinwand.measureText(schild).width + 6 : 0, h = 18, d = p.r + 4;
      let seite = "keine unten", dx = 0;
      if (schild) {
        const wahl = [["rechts", p.x + d, p.y - 9], ["links", p.x - d - w, p.y - 9], ["unten", p.x - w / 2, p.y + d], ["oben", p.x - w / 2, p.y - d - h]], platz = wahl.find(([, x, y]) => frei({ x, y, b: w, h }));
        if (platz) { seite = platz[0]; belegt.push({ x: platz[1], y: platz[2], b: w, h }); }
        else { const s = wahl.find(([, x, y]) => drin({ x, y, b: w, h }) && !treffen({ x, y, b: w, h }, k) && !nadeln.some((q, j) => j !== i && treffen({ x, y, b: w, h }, q))) || wahl[2]; seite = "keine " + s[0]; if (s[0] === "unten" || s[0] === "oben") dx = klemm(p.x - w / 2, 6, r.b - w - 12) - (p.x - w / 2); }
      }
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 4) linien.push(`<path class="k-linie" d="M${p.x0.toFixed(1)} ${p.y0.toFixed(1)}L${p.x.toFixed(1)} ${p.y.toFixed(1)}"/><circle class="k-ort" cx="${p.x0.toFixed(1)}" cy="${p.y0.toFixed(1)}" r="2.5"/>`);
      const stil = `left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px;--n:${(2 * p.r).toFixed(0)}px`, name = schild ? `<span class="schild ${seite}"${dx ? ` style="translate:${dx.toFixed(1)}px 0"` : ""} aria-hidden="true">${t(schild)}</span>` : "";
      return p.o ? `<a class="nadel ${p.o.stufe}" href="#" draggable="false" data-obj="${p.o.id}" style="${stil}" aria-label="${t(p.o.adresse)}, ${t(p.o.ort)}, ${t(H.band(p.o).kurz)}">${Z(B.artSymbol(p.o))}${name}</a>`
        : `<button type="button" class="nadel buendel ${besteStufe(p.liste)}" data-tu="karte" data-wert="buendel|${i}" data-objs="${p.liste.map(o => o.id).join(" ")}" style="${stil}" aria-label="${p.liste.length} Treffer${schild ? ` in ${t(schild)}` : ""}, näher zeigen"><b>${p.liste.length}</b>${name}</button>`;
    });
    // Namen der Länder, näher auch der Bezirke, nur wo Platz bleibt
    B.leinwand.font = r.klein; const namen = [];
    const beschrifte = (name, x, y, breite) => { const w = B.leinwand.measureText(name).width + 6, q = { x: x - w / 2, y: y - 9, b: w, h: 18 }; if (w < breite && frei(q)) { belegt.push(q); namen.push(`<text class="k-name" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${t(name)}</text>`); } };
    if (m < 4) K.laender.forEach(l => beschrifte(l.name, x0 + l.mitte[0] * m, y0 + l.mitte[1] * m, B.form(l).b * m * 1.05));
    else for (const [alle, u] of [[K.bezirke, null], [K.wien.bezirke, WIEN]]) for (const b of alle) {
      if (b.nr === "900") continue;
      const f = B.form(b), q = u ? { x: u.x + f.x * u.sx, y: u.y + f.y * u.sy, b: f.b * u.sx, h: f.h * u.sy } : f;
      if (x0 + (q.x + q.b) * m < 0 || x0 + q.x * m > r.b || y0 + (q.y + q.h) * m < 0 || y0 + q.y * m > r.h || q.b * m < 50) continue;
      const c = innen(b), p = u ? { x: u.x + c.x * u.sx, y: u.y + c.y * u.sy } : c; beschrifte(B.kurzname(b), x0 + p.x * m, y0 + p.y * m, q.b * m);
    }
    marken = sichtbar; bild.schrift.innerHTML = namen.join("") + linien.join(""); bild.nadeln.innerHTML = teile.join("");
    const ohne = window.ANSICHTEN.nahe().length - liste.length; bild.quelle.textContent = `${ohne ? `${ohne === 1 ? "Ein Treffer" : `${ohne} Treffer`} ohne bekannte Lage. ` : ""}${K.quelle}`;
    el.setAttribute("aria-label", `Karte, ${liste.length} Treffer. Pfeiltasten verschieben, Plus und Minus vergrößern und verkleinern.`);
    window.LANDKARTE.nachher?.();
  }
  const WIEN = { sx: 1 / 7.6378, sy: 1 / 7.6371, x: 866.313, y: 134.014 };
  // Punkt im Bezirk mit dem meisten Platz rundherum, für den Namen
  const mitten = new Map();
  function innen(b) {
    if (mitten.has(b)) return mitten.get(b);
    const f = B.form(b), drin = [], raus = [], N = 13; let bester = { x: f.x + f.b / 2, y: f.y + f.h / 2 }, weit = -1;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const p = [f.x + (f.b * i) / N, f.y + (f.h * j) / N]; (B.leinwand.isPointInPath(f.pfad, p[0], p[1]) ? drin : raus).push(p); }
    for (const p of drin) { const d = Math.min(...raus.map(q => Math.hypot((p[0] - q[0]) * 0.55, p[1] - q[1]))); if (d > weit) { weit = d; bester = { x: p[0], y: p[1] }; } }
    mitten.set(b, bester); return bester;
  }

  // ---------- Bewegen ----------
  function setze(ziel, sanft = true, danach) {
    const nach = { m: klemm(ziel.m, r.kleinst, GROESST), x: klemm(ziel.x, 0, LB), y: klemm(ziel.y, 0, LH) }, von = { m: blick.m, x: blick.x, y: blick.y }, nr = ++lauf, start = performance.now();
    if (!sanft || RUHIG.matches || !von.m) { Object.assign(blick, nach); male(); danach?.(); return; }
    const schritt = jetzt => {
      if (nr !== lauf || !el?.isConnected) return;
      const x = klemm((jetzt - start) / 320, 0, 1), e = 1 - (1 - x) ** 3; blick.m = von.m * (nach.m / von.m) ** e;
      const q = Math.abs(nach.m - von.m) < 1e-6 ? e : (1 / von.m - 1 / blick.m) / (1 / von.m - 1 / nach.m); // so bleibt der Weg auf dem Bildschirm gerade
      blick.x = von.x + (nach.x - von.x) * q; blick.y = von.y + (nach.y - von.y) * q; male(); x < 1 ? requestAnimationFrame(schritt) : danach?.();
    };
    requestAnimationFrame(schritt);
  }
  const zoome = (faktor, px = r.mx, py = r.my, sanft = true) => { // der Punkt unter dem Zeiger bleibt stehen
    const m = klemm(blick.m * faktor, r.kleinst, GROESST), x = (px - ox()) / blick.m, y = (py - oy()) / blick.m; blick.frei = true;
    setze({ m, x: x - (px - r.mx) / m, y: y - (py - r.my) / m }, sanft);
  };
  const alle = (sanft = true) => { blick.frei = false; setze(passend(mitLage().map(ort)), sanft); };
  function verschiebe(dx, dy, fertig) { // beim Ziehen wandert alles gemeinsam, Namen und Bündel entstehen erst danach neu
    blick.frei = true; blick.x = klemm(blick.x - dx / blick.m, 0, LB); blick.y = klemm(blick.y - dy / blick.m, 0, LH);
    if (fertig) return male();
    bild.welt.setAttribute("transform", `translate(${ox().toFixed(2)} ${oy().toFixed(2)}) scale(${blick.m.toFixed(4)})`);
  }
  function bediene(e0) {
    const zeiger = new Map(); let gezogen = false, weg = [0, 0], griff = null, ruhe = 0;
    const lagen = () => [...zeiger.values()], mitte = () => { const l = lagen(), k = e0.getBoundingClientRect(); return { x: l.reduce((s, p) => s + p.x, 0) / l.length - k.left, y: l.reduce((s, p) => s + p.y, 0) / l.length - k.top, d: l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0 }; };
    e0.addEventListener("pointerdown", e => {
      if ((e.pointerType === "mouse" && e.button) || e.target.closest(".k-knoepfe")) return;
      lauf++; zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY }); griff = mitte(); if (zeiger.size === 1) { gezogen = false; weg = [0, 0]; }
    });
    e0.addEventListener("pointermove", e => {
      if (!zeiger.has(e.pointerId)) return;
      zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY }); const n = mitte(), dx = n.x - griff.x, dy = n.y - griff.y;
      if (!gezogen && zeiger.size === 1 && Math.hypot(dx, dy) < 5) return;
      if (!gezogen) { gezogen = true; e0.classList.add("zieht"); for (const id of zeiger.keys()) try { e0.setPointerCapture(id); } catch { /* Finger schon weg */ } }
      if (n.d && griff.d) { const m = klemm(blick.m * (n.d / griff.d), r.kleinst, GROESST), x = (griff.x - ox()) / blick.m, y = (griff.y - oy()) / blick.m; Object.assign(blick, { m, x: x - (n.x - r.mx) / m, y: y - (n.y - r.my) / m, frei: true }); male(); weg = [0, 0]; }
      else { weg[0] += dx; weg[1] += dy; verschiebe(dx, dy); bild.nadeln.style.translate = bild.schrift.style.translate = `${weg[0]}px ${weg[1]}px`; }
      griff = n;
    });
    const los = e => { if (!zeiger.delete(e.pointerId)) return; if (zeiger.size) { griff = mitte(); return; } e0.classList.remove("zieht"); if (gezogen) { male(); setTimeout(() => { gezogen = false; }); } };
    e0.addEventListener("pointerup", los); e0.addEventListener("pointercancel", los);
    e0.addEventListener("click", e => { if (gezogen) { e.preventDefault(); e.stopPropagation(); } }, true); // Ziehen ist kein Tippen
    e0.addEventListener("dragstart", e => e.preventDefault());
    e0.addEventListener("dblclick", e => { if (e.target.closest(".nadel, .k-knoepfe")) return; const k = e0.getBoundingClientRect(); zoome(2, e.clientX - k.left, e.clientY - k.top); });
    e0.addEventListener("wheel", e => {
      if (e.target.closest(".k-knoepfe")) return; e.preventDefault(); lauf++;
      const k = e0.getBoundingClientRect(), d = klemm(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -240, 240); clearTimeout(ruhe); zoome(Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX - k.left, e.clientY - k.top, false);
    }, { passive: false });
    e0.addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const w = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[e.key];
      if (w && e.target === e0) { e.preventDefault(); e.stopPropagation(); verschiebe(w[0], w[1], true); }
      else if (e.key === "+" || e.key === "-") { e.preventDefault(); zoome(e.key === "+" ? 1.6 : 1 / 1.6); }
    });
    // Der Browser rollt sonst zur gewählten Nadel und verschiebt dabei die ganze Karte
    e0.addEventListener("scroll", () => { e0.scrollTop = e0.scrollLeft = 0; });
  }

  window.LANDKARTE = {
    nachher: null, // ruft app.js nach jedem Zeichnen, damit die Auswahl sichtbar bleibt
    zeichne(feld) {
      const neu = el !== feld; el = feld; if (!el.clientWidth || !el.clientHeight) return;
      if (neu || !bild || !el.firstElementChild) geruest();
      masse(); const s = `${S.profil}|${S.sicht}|${BREIT.matches}`;
      if (blick.schluessel !== s || !blick.frei) { blick.schluessel = s; alle(false); } else setze(blick, false);
    },
    neu() { if (el?.isConnected) { const s = `${S.profil}|${S.sicht}|${BREIT.matches}`; if (blick.schluessel !== s) { blick.schluessel = s; alle(); } else male(); } },
    tu(wert) {
      if (wert === "naeher") return zoome(1.7); if (wert === "weiter") return zoome(1 / 1.7); if (wert === "alle") return alle();
      const liste = marken[Number(wert.split("|")[1])]?.liste; if (!liste) return;
      const p = passend(liste.map(ort), GROESST); p.m = klemm(p.m, blick.m * 1.8, Math.max(EINZELN * 1.4, blick.m * 1.8)); blick.frei = true; // jeder Tipp bringt einen merklich weiter
      setze(p, true, () => $$(".nadel", el).find(n => (n.dataset.obj ? [n.dataset.obj] : n.dataset.objs.split(" ")).some(id => liste.some(o => o.id === id)))?.focus({ preventScroll: true }));
    },
    // Rückt ein gewähltes Objekt ins Bild, falls es außerhalb liegt
    zeige(o) {
      if (!el?.isConnected || !r || !o?.lage) return;
      if ((dazu(mitLage())?.id || "") !== zusatz) male();
      const p = ort(o), fehlt = (q, a, b) => { const rand = Math.min(80, (b - a) / 4); return q < a + 20 ? q - a - rand : q > b - 20 ? q - b + rand : 0; };
      const dx = fehlt(ox() + p.x * blick.m, r.links, r.b - r.rechts), dy = fehlt(oy() + p.y * blick.m, r.oben, r.h - r.unten);
      if (dx || dy) setze({ m: blick.m, x: blick.x + dx / blick.m, y: blick.y + dy / blick.m });
    },
    vergiss() { lauf++; el = r = bild = null; marken = []; Object.assign(blick, { schluessel: "", m: 0, x: LB / 2, y: LH / 2, frei: false }); },
    stand: () => ({ ...blick, marken: marken.length }),
  };
})();
