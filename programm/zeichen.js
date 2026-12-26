// Eigene Symbole, 24er-Raster, Strich 2, runde Enden. Farbe kommt immer aus currentColor.
(function () {
  "use strict";
  let nr = 0;
  // Ausgestanzte Teile: Schwarz in der Maske schneidet ein Loch, damit das Symbol auf jedem Grund stimmt.
  const stanze = (form, loch) => {
    const id = "st" + ++nr;
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><g fill="none" stroke="#000" stroke-width="2.1">${loch}</g></mask><g mask="url(#${id})" fill="currentColor" stroke="none">${form}</g>`;
  };
  const punkt = (x, y, r = 1.35) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" stroke="none"/>`;
  const ring = '<circle cx="12" cy="12" r="9.2"/>';

  const FORMEN = {
    // Bereiche, gefüllt
    heute: tag => stanze('<path d="M7 2.8h10a4.2 4.2 0 0 1 4.2 4.2v.5H2.8V7A4.2 4.2 0 0 1 7 2.8z"/><path d="M2.8 9.1h18.4V17a4.2 4.2 0 0 1-4.2 4.2H7A4.2 4.2 0 0 1 2.8 17z"/>',
      `<text x="12" y="18.6" text-anchor="middle" font-size="10" font-weight="700" fill="#000" stroke="none" style="font-family:var(--schrift);letter-spacing:-.03em">${tag}</text>`),
    treffer: () => stanze('<path d="M10.6 3.1a2.1 2.1 0 0 1 2.8 0l7.7 6.9c.8.7.3 2-.7 2h-.9v6.7a2.3 2.3 0 0 1-2.3 2.3H6.8a2.3 2.3 0 0 1-2.3-2.3V12h-.9c-1 0-1.5-1.3-.7-2z"/>',
      '<path d="M9.6 21.5v-5a1.3 1.3 0 0 1 1.3-1.3h2.2a1.3 1.3 0 0 1 1.3 1.3v5z" fill="#000" stroke="none"/>'),
    vergleich: () => '<g fill="currentColor" stroke="none"><rect x="2.6" y="3.4" width="8.4" height="17.2" rx="2.4"/><rect x="13" y="3.4" width="8.4" height="17.2" rx="2.4"/></g>',
    fristen: () => stanze('<circle cx="12" cy="12" r="9.7"/>', '<path d="M12 6.6V12l3.7 2.4"/>'),
    archiv: () => '<g fill="currentColor" stroke="none"><rect x="2.4" y="3.8" width="19.2" height="5" rx="1.7"/><path fill-rule="evenodd" d="M3.9 10.3h16.2v6.9a3.2 3.2 0 0 1-3.2 3.2H7.1a3.2 3.2 0 0 1-3.2-3.2zm5.9 2.3a.95.95 0 0 0 0 1.9h4.4a.95.95 0 0 0 0-1.9z"/></g>',

    // Status
    beobachten: () => '<path d="M2.3 12C4.7 7.8 8 5.7 12 5.7s7.3 2.1 9.7 6.3c-2.4 4.2-5.7 6.3-9.7 6.3S4.7 16.2 2.3 12z"/><circle cx="12" cy="12" r="2.9"/>',
    besichtigen: () => '<circle cx="8.1" cy="15.9" r="4.8"/><path d="M11.6 12.4 20.2 3.8M16.3 7.7l3 3M13.5 10.5l1.7 1.7"/>',
    bieten: () => ring + '<path d="M15.3 8.7a4.3 4.3 0 1 0 0 6.6M7.4 10.9h5.4M7.4 13.2h4.9"/>',
    verworfen: () => ring + '<path d="m9 9 6 6M15 9l-6 6"/>',

    // Bedienung
    zahnrad: () => '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2.3"/><path d="M12 2.3v3M12 18.7v3M2.3 12h3M18.7 12h3M5.14 5.14l2.12 2.12M16.74 16.74l2.12 2.12M5.14 18.86l2.12-2.12M16.74 7.26l2.12-2.12" stroke-width="2.8" stroke-linecap="butt"/>',
    links: () => '<path d="M14.7 5 7.9 12l6.8 7"/>',
    rechts: () => '<path d="M9.3 5l6.8 7-6.8 7"/>',
    auf: () => '<path d="M5 14.7 12 7.9l7 6.8"/>',
    ab: () => '<path d="M5 9.3 12 16.1l7-6.8"/>',
    zu: () => '<path d="m6.3 6.3 11.4 11.4M17.7 6.3 6.3 17.7"/>',
    haken: () => '<path d="m5 12.8 4.7 4.7L19 6.9"/>',
    hinaus: () => '<path d="M7.3 16.7 16.7 7.3M8.9 7.3h7.8v7.8"/>',
    lupe: () => '<circle cx="10.6" cy="10.6" r="6.9"/><path d="m15.7 15.7 5 5M10.6 7.7v5.8M7.7 10.6h5.8"/>',
    lupeweg: () => '<circle cx="10.6" cy="10.6" r="6.9"/><path d="m15.7 15.7 5 5M7.7 10.6h5.8"/>',

    // Sperre, Karte und Liste, Werkzeug
    schloss: () => '<rect x="4.8" y="10.6" width="14.4" height="10.2" rx="2.8"/><path d="M8 10.6V7.4a4 4 0 0 1 8 0v3.2"/>',
    karte: () => '<path d="M3.4 6.9 9 4.2l6 2.7 5.6-2.7v12.9L15 19.8l-6-2.7-5.6 2.7zM9 4.2v12.9M15 6.9v12.9"/>',
    liste: () => '<path d="M9 6.4h11.4M9 12h11.4M9 17.6h11.4"/><path d="M4.4 6.4h.01M4.4 12h.01M4.4 17.6h.01" stroke-width="3.2"/>',
    kalender: () => '<rect x="3.2" y="4.7" width="17.6" height="16" rx="3.6"/><path d="M3.2 9.5h17.6M8 2.8v3.6M16 2.8v3.6M12 12.1v5.6M9.2 14.9h5.6"/>',
    kopieren: () => '<rect x="8.6" y="8.6" width="12" height="12" rx="3"/><path d="M15.4 5.4a2.9 2.9 0 0 0-2.8-2H6.4a3 3 0 0 0-3 3v6.2a2.9 2.9 0 0 0 2 2.8"/>',
    sichern: () => '<path d="M12 3.4v11.4M7.5 10.6l4.5 4.5 4.5-4.5M3.8 15.8v1.8a3 3 0 0 0 3 3h10.4a3 3 0 0 0 3-3v-1.8"/>',
    teilen: () => '<path d="M12 15.2V3.8M7.5 8.1 12 3.6l4.5 4.5M3.8 15.8v1.8a3 3 0 0 0 3 3h10.4a3 3 0 0 0 3-3v-1.8"/>',
    groesser: () => '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
    kleiner: () => '<path d="M5.2 12h13.6"/>',
    alles: () => '<path d="M3.8 9V6.4a2.6 2.6 0 0 1 2.6-2.6H9M15 3.8h2.6a2.6 2.6 0 0 1 2.6 2.6V9M20.2 15v2.6a2.6 2.6 0 0 1-2.6 2.6H15M9 20.2H6.4a2.6 2.6 0 0 1-2.6-2.6V15"/>',
    dazu: () => stanze('<circle cx="12" cy="12" r="10"/>', '<path d="M12 7.6v8.8M7.6 12h8.8"/>'),
    entfernen: () => stanze('<circle cx="12" cy="12" r="10"/>', '<path d="M7.6 12h8.8"/>'),
    ort: () => '<path d="M12 21.2c4.6-4.4 7-7.9 7-11.1a7 7 0 1 0-14 0c0 3.2 2.4 6.7 7 11.1z"/><circle cx="12" cy="10" r="2.5"/>',
    suche: () => '<circle cx="10.6" cy="10.6" r="6.9"/><path d="m15.7 15.7 5 5"/>',

    // Urteil
    plus: () => ring + '<path d="M12 7.9v8.2M7.9 12h8.2"/>',
    minus: () => ring + '<path d="M7.9 12h8.2"/>',
    fest: () => stanze('<circle cx="12" cy="12" r="10"/>', '<path d="m7.6 12.4 3 3 5.8-6.5"/>'),
    knapp: () => ring + '<path d="M12 2.8a9.2 9.2 0 0 0 0 18.4z" fill="currentColor"/>',
    zuwenig: () => ring + '<path d="m9 9 6 6M15 9l-6 6"/>',
    fehlt: () => '<circle cx="12" cy="12" r="9.2" stroke-dasharray="3.3 2.48"/>',
    ungeklaert: () => ring + '<path d="M9.5 9.6a2.6 2.6 0 1 1 3.9 2.3c-.9.5-1.4 1-1.4 1.9"/><circle cx="12" cy="16.7" r=".6" fill="currentColor" stroke-width="1.2"/>',
    offen: () => ring,
    erledigt: () => stanze('<circle cx="12" cy="12" r="10.2"/>', '<path d="m7.6 12.4 3 3 5.8-6.5"/>'),

    // Warnstufen: jede hat eine eigene Form
    stopp: () => stanze('<path d="M8.2 2.3h7.6c.4 0 .8.2 1.1.5l4.3 4.3c.3.3.5.7.5 1.1v7.6c0 .4-.2.8-.5 1.1l-4.3 4.3c-.3.3-.7.5-1.1.5H8.2c-.4 0-.8-.2-1.1-.5l-4.3-4.3c-.3-.3-.5-.7-.5-1.1V8.2c0-.4.2-.8.5-1.1l4.3-4.3c.3-.3.7-.5 1.1-.5z"/>', '<path d="M12 7v5.7"/>' + punkt(12, 16.4)),
    achtung: () => stanze('<path d="M10 3.5a2.3 2.3 0 0 1 4 0l8 14a2.3 2.3 0 0 1-2 3.5H4a2.3 2.3 0 0 1-2-3.5z"/>', '<path d="M12 8.7v4.9"/>' + punkt(12, 17.2)),
    hinweis: () => stanze('<circle cx="12" cy="12" r="10"/>', '<path d="M12 11.3v5.2"/>' + punkt(12, 7.7)),
    uhralt: () => '<path d="M3.5 8.6A9.2 9.2 0 1 1 2.8 12M3.1 3.9v4.9H8M12 7.2V12l3.3 2.1"/>',
    stoerung: () => '<path d="M7.3 18.8a4.6 4.6 0 0 1-.7-9.2 6 6 0 0 1 11.5 1.5 3.9 3.9 0 0 1 .5 7.7M12 11.8v4.3"/><circle cx="12" cy="19.3" r=".6" fill="currentColor" stroke-width="1.2"/>',

    // Arten von Objekten auf der Karte
    wohnung: () => '<path d="M5.5 20.5V5.8a2.5 2.5 0 0 1 2.5-2.5h8a2.5 2.5 0 0 1 2.5 2.5v14.7M3.3 20.7h17.4M9.5 8h.01M14.5 8h.01M9.5 12.3h.01M14.5 12.3h.01M12 20.5v-3.7"/>',
    haus: () => '<path d="M3.2 11.3 12 3.7l8.8 7.6M5.7 9.5v11h12.6v-11M12 20.5v-5"/>',
    grund: () => '<path d="M4.2 8.9 14.8 4l5 9.4L9.5 20z"/><path d="M4.2 8.9v.01M14.8 4v.01M19.8 13.4v.01M9.5 20v.01" stroke-width="4.6"/>',
  };

  // Symbol als SVG. Es ist immer Beiwerk, der Text steht daneben oder im aria-label des Knopfs.
  window.ZEICHEN = (name, klasse = "", mehr) =>
    `<svg class="z ${klasse}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${FORMEN[name](mehr)}</svg>`;
})();
