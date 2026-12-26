// Legt das Programm am Gerät ab. Danach kommt jede Datei von dort, ins Netz geht nichts mehr.
// Nur nach einer neuen Fassung dieser einen Datei sieht der Browser selbst nach. Übernommen wird sie auf Wunsch.
"use strict";
const FASSUNG = "e5ee 852a";
const DATEIEN = {
  "app.webmanifest": "vGfWLNiHxEpDpyU/PU0W5YYEO/NxyScr5tEvKQA9Lgs=",
  "bild-180.png": "2Rc1r5Vb/v9sfs+V7Tomeg5xQKrIK+SpbcCUNxoxzIk=",
  "bild-192.png": "mMNZt8gtuyQw9RL1WjFArl29VIaaZePhRR08hSlLvvs=",
  "bild-512.png": "/oFEq5Rt9K9Fn+o5sUI4q02/LWYK44/Lb4rdqR2WcR0=",
  "index.html": "N27FCT2RKBKD8wt0Yjzrrf1K2oVP4Q1XVHgBtkUyY8s=",
  "programm/ansichten.js": "P7qX8RobXf4rPExhsmxxx6hH14W9hxoLiEWyBPcvjxc=",
  "programm/app.js": "fvmSZbWxug7htWYN/xvNF1TSvAEUNySHWmM2RiKipMc=",
  "programm/bausteine.js": "2MlnuFKia5J5Nxxhq7ILgCIzftyQz4ZdDfR+L5viW/w=",
  "programm/ertragswert.js": "6giCODKjiDYLto322PIG/xJeBrreY+XrQZHr06pVoeE=",
  "programm/geraet.js": "HTRFvc06UX4sD6M5d8MAv2uEnSke6C0NVn61+Z64Qp8=",
  "programm/geraetseiten.js": "VQGuvyalT6Z0tKkuI1gW5Keeeyr+RZUHjXGv0b382Lw=",
  "programm/hilfe.js": "LpET9nMM/1WwNUczbx7ii2JzO/qItUiwLXb3EugwTQY=",
  "programm/kalender.js": "75urTnKUZ0FQkN+0kd9+8ZeAmLLC918ZoeZJZ/0PhiA=",
  "programm/karte.js": "b5S4uIowjHe9oR24BI2dVpqDsb3dbpWRyK3S6ttZtMY=",
  "programm/landkarte.js": "q+aFnHTOkVOPPvjtgBlipknA7oLBnkRGTwTmsBu4Ztg=",
  "programm/paket.js": "xOccs0aYxYz76fLlG73NPdIeDiFSU+ZJD+nWQyc4PyQ=",
  "programm/preise.js": "FkJGWvoims4XoAw/+9Oqf9KwRZgFjYkC1NNpVdJK1W4=",
  "programm/recht.js": "zPcOkVl7dXTEQ/wucp9+jaRQ6hDCknCRs9d5gP6C2k4=",
  "programm/regeln.js": "sph25cXAYvhl+UkWu9uQH+s03Kp+jqc2gBJi7iryckQ=",
  "programm/schloss.js": "mO9ekIDVvxFtUrwmX3MPgMl4YDxZM1Efjj46xFR81hU=",
  "programm/stil.css": "lBldd4BJUrL0Af4TAqYX/hTX5fGlzCCfkeMHVLCIG1c=",
  "programm/zeichen.js": "Om4NubUF28U5piz3skCL2TtSsfaigm0TKzMIfRTAdow="
}; // Name und Prüfsumme (SHA-256)
const LAGER = "programm-" + FASSUNG, WURZEL = new URL("./", self.location.href);

async function hole(name) {
  const a = await fetch(new Request(new URL(name, WURZEL), { cache: "reload", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" }));
  if (!a.ok) throw new Error("fehlt: " + name);
  const b = await a.arrayBuffer(), summe = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", b))));
  if (summe !== DATEIEN[name]) throw new Error("verändert: " + name);
  return new Response(b, { headers: { "Content-Type": a.headers.get("Content-Type") || "application/octet-stream", "X-Content-Type-Options": "nosniff" } });
}
self.addEventListener("install", e => e.waitUntil((async () => {
  const lager = await caches.open(LAGER);
  await Promise.all(Object.keys(DATEIEN).map(async name => lager.put(new URL(name, WURZEL), await hole(name))));
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith("programm-") && n !== LAGER) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url), name = u.href.split(/[?#]/)[0] === WURZEL.href || e.request.mode === "navigate" ? "index.html" : u.href.startsWith(WURZEL.href) ? decodeURIComponent(u.pathname.slice(WURZEL.pathname.length)) : "";
  e.respondWith((async () => {
    if (e.request.method !== "GET" || !Object.hasOwn(DATEIEN, name)) return new Response("", { status: 404 });
    const lager = await caches.open(LAGER), da = await lager.match(new URL(name, WURZEL)); if (da) return da;
    const neu = await hole(name); await lager.put(new URL(name, WURZEL), neu.clone()); return neu; // das Gerät hat aufgeräumt
  })());
});
self.addEventListener("message", e => { if (e.data === "fassung") e.ports[0]?.postMessage(FASSUNG); if (e.data === "uebernehmen") self.skipWaiting(); });
