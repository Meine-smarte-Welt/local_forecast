/**
 * Lovelace-Karte für die Integration "Lokale Wetterprognose".
 *
 * Version 0.4.4 - Rückmeldung und „Meine smarte Welt“ hinter dem Zahnrad (Regelwerk 12, Teil 0).
 * Version 0.4.3 - vollständige Neufassung nach dem offiziell dokumentierten
 * Kartenmuster von Home Assistant, um die Ursache des Ladekreises strukturell
 * auszuschließen:
 *
 *  - customElements.define läuft ALS ERSTES und ist gegen Doppelregistrierung
 *    geschützt. Wird die Datei doppelt geladen (Ressource + Cache), warf der
 *    zweite define-Aufruf früher einen Fehler, der die Registrierung des
 *    ganzen Moduls abbrach - der Browser wartete dann ewig auf ein Element,
 *    das nie fertig definiert wurde. Genau das erzeugt den drehenden Kreis.
 *  - Light DOM statt Shadow DOM. Die HA-Elemente ha-card und ha-icon erben so
 *    Stile und Ladeverhalten der Umgebung; im Shadow DOM war ha-icon zeitweise
 *    undefiniert.
 *  - Gerendert wird über ein einmal erzeugtes Grundgerüst, dessen Inhalt bei
 *    Aktualisierung ersetzt wird - nicht durch komplettes Neuschreiben bei
 *    jeder Zustandsänderung.
 *
 * Gestaltungsgedanke unverändert: das Zambretti-Verfahren stammt vom
 * Barografen von Negretti & Zambra. Herzstück ist der Druckverlauf, aus dem
 * die Prognose entsteht - die durchgezogene Kurve der echte Verlauf, die
 * gestrichelte Gerade die Tendenz, mit der gerechnet wird. Farben durchgängig
 * aus den CSS-Variablen von Home Assistant.
 */

const CARD_VERSION = "0.4.4";

// Doppelregistrierung abfangen, BEVOR irgendetwas anderes passiert. Das ist
// der wichtigste Unterschied zu den Vorversionen.
if (!customElements.get("local-forecast-card")) {

const STRINGS = {
  noEntity:
    "Keine Entität angegeben. Bitte in der Kartenkonfiguration eine Entität der Domäne weather auswählen.",
  notFound: (id) => `Entität ${id} existiert nicht.`,
  wrongDomain: "Diese Karte erwartet eine Entität aus der Domäne weather.",
  warmup:
    "Noch keine Prognose. Die Druckhistorie ist zu kurz - das legt sich nach wenigen Messungen.",
  noHistory:
    "Kein Druckverlauf verfügbar. Der Recorder zeichnet diesen Sensor nicht auf, oder es liegen noch keine Daten vor.",
  chartLabel: "Barograf",
  settings: "Einstellungen",
  cardVersion: "Karte",
  loading: "wird geladen …",
  now: "jetzt",
  covered: (p) => `${p} % bedeckt`,
  outlook: "Ausblick",
  until: (time) => `bis ${time} Uhr`,
  unchanged: "durchgehend gleiche Erwartung",
  noForecast: "Noch keine Prognose abrufbar.",
  rising: "steigend",
  falling: "fallend",
  steady: "gleichbleibend",
};

// --- Rückmeldung, experimentelle Funktionen und „Meine smarte Welt“ (seit 1.3.0) ------
/* Rückmeldeknöpfe für die Karten von „Meine smarte Welt“ – übernommen aus der Vorlage
   14_Vorlage-Rueckmeldung-Karte.md (Content System 4.6.0), in die Karte eingefügt (ohne export).
   Ergänzt nach Regelwerk 12, Teil 0.11 und 0.13:
   - Texte für alle Projektsprachen (nl, fr, es, sr, sr-Latn), Sprach-Tag wird nicht blind gekürzt,
   - YouTube-Link mit ?sub_confirmation=1 und „Unterstützen“ (Linktree),
   - Haken: onSent nach erfolgreichem Senden; Kreuz: onSent, wenn die Feedback-Seite nach dem
     Absenden ein zweites Mal lädt (die Seite läuft ohne Skripte, so wie in FRITZ!Box Netzwerk),
   - onClosed beim Schließen des Fensters, Liste mit Vermerk „Rückmeldung gegeben“.
   Gesendet wird nur nach einem Klick auf „Senden“ bzw. „Absenden“; keine Namen, IDs, Adressen. */
const MSW_ZIEL = 'https://feedback.meinesmartewelt.de/';
const MSW_TICKETS = 'https://meinesmartewelt.de/meine-tickets';
const MSW_UNTERSTUETZEN = 'https://meinesmartewelt.de/linktree';
// Symbole aus Home Assistant (Material Design Icons). Für TikTok gibt es dort keines, deshalb die Note.
const MSW_KANAELE = [
  ['YouTube', 'mdi:youtube', 'https://www.youtube.com/@meinesmartewelt?sub_confirmation=1'],
  ['Facebook', 'mdi:facebook', 'https://www.facebook.com/meinesmartewelt'],
  ['Instagram', 'mdi:instagram', 'https://www.instagram.com/meinesmartewelt'],
  ['TikTok', 'mdi:music-note', 'https://www.tiktok.com/@meinesmartewelt'],
  ['GitHub', 'mdi:github', 'https://github.com/meine-smarte-welt'],
  ['Blog', 'mdi:web', 'https://meinesmartewelt.de']];
const MSW_TEXTE = {
  de: {neu: 'Neu', experimentell: 'Experimentell', ok: 'Funktioniert bei mir', fehler: 'Fehler melden',
    okTitel: 'Funktion als getestet melden?', fehlerTitel: 'Fehler melden', wunschTitel: 'Dein Wunsch', meldungTitel: 'Deine Rückmeldung',
    gesendet: 'Das wird an meinesmartewelt.de gesendet:',
    senden: 'Senden', abbrechen: 'Abbrechen', schliessen: 'Schließen', danke: 'Danke, angekommen.',
    weg: 'Senden nicht möglich.', formular: 'Im Browser öffnen', rueck: 'Rückmeldung geben', wunsch: 'Wunsch vorschlagen',
    hilfe: 'Individuelle Hilfe: meine Tickets', folgen: 'Folgen unterstützt meine Arbeit.', unterstuetzen: 'Unterstützen',
    liste: 'Experimentelle Funktionen', bitte: 'Mit der Maus über „Experimentell“ fahren (am Handy antippen): ✓ funktioniert, ✕ Fehler.',
    keine: 'Aktuell gibt es keine experimentellen Funktionen.', gegeben: 'Rückmeldung gegeben'},
  en: {neu: 'New', experimentell: 'Experimental', ok: 'Works for me', fehler: 'Report a problem',
    okTitel: 'Report this feature as tested?', fehlerTitel: 'What happened?', wunschTitel: 'Your wish', meldungTitel: 'Your feedback',
    gesendet: 'This will be sent to meinesmartewelt.de:',
    senden: 'Send', abbrechen: 'Cancel', schliessen: 'Close', danke: 'Thank you, received.',
    weg: 'Could not send.', formular: 'Open in browser', rueck: 'Give feedback', wunsch: 'Request a feature',
    hilfe: 'Individual help: my tickets', folgen: 'Following supports my work.', unterstuetzen: 'Support',
    liste: 'Experimental features', bitte: 'Hover over “Experimental” (tap on a phone): ✓ works, ✕ problem.',
    keine: 'There are no experimental features at the moment.', gegeben: 'Feedback given'},
  nl: {neu: 'Nieuw', experimentell: 'Experimenteel', ok: 'Werkt bij mij', fehler: 'Probleem melden',
    okTitel: 'Functie als getest melden?', fehlerTitel: 'Probleem melden', wunschTitel: 'Jouw wens', meldungTitel: 'Jouw feedback',
    gesendet: 'Dit wordt naar meinesmartewelt.de gestuurd:',
    senden: 'Versturen', abbrechen: 'Annuleren', schliessen: 'Sluiten', danke: 'Bedankt, ontvangen.',
    weg: 'Versturen niet mogelijk.', formular: 'In browser openen', rueck: 'Feedback geven', wunsch: 'Wens voorstellen',
    hilfe: 'Persoonlijke hulp: mijn tickets', folgen: 'Volgen steunt mijn werk.', unterstuetzen: 'Steunen',
    liste: 'Experimentele functies', bitte: 'Beweeg de muis over „Experimenteel” (op de telefoon tikken): ✓ werkt, ✕ probleem.',
    keine: 'Er zijn momenteel geen experimentele functies.', gegeben: 'Feedback gegeven'},
  fr: {neu: 'Nouveau', experimentell: 'Expérimental', ok: 'Ça marche chez moi', fehler: 'Signaler un problème',
    okTitel: 'Signaler cette fonction comme testée ?', fehlerTitel: 'Signaler un problème', wunschTitel: 'Ton souhait', meldungTitel: 'Ton retour',
    gesendet: 'Ceci sera envoyé à meinesmartewelt.de :',
    senden: 'Envoyer', abbrechen: 'Annuler', schliessen: 'Fermer', danke: 'Merci, bien reçu.',
    weg: 'Envoi impossible.', formular: 'Ouvrir dans le navigateur', rueck: 'Donner un retour', wunsch: 'Proposer une idée',
    hilfe: 'Aide individuelle : mes tickets', folgen: 'Me suivre soutient mon travail.', unterstuetzen: 'Soutenir',
    liste: 'Fonctions expérimentales', bitte: 'Survole « Expérimental » avec la souris (touche sur mobile) : ✓ fonctionne, ✕ problème.',
    keine: 'Il n’y a actuellement aucune fonction expérimentale.', gegeben: 'Retour envoyé'},
  es: {neu: 'Nuevo', experimentell: 'Experimental', ok: 'Me funciona', fehler: 'Informar de un problema',
    okTitel: '¿Marcar esta función como probada?', fehlerTitel: 'Informar de un problema', wunschTitel: 'Tu deseo', meldungTitel: 'Tu opinión',
    gesendet: 'Esto se enviará a meinesmartewelt.de:',
    senden: 'Enviar', abbrechen: 'Cancelar', schliessen: 'Cerrar', danke: 'Gracias, recibido.',
    weg: 'No se pudo enviar.', formular: 'Abrir en el navegador', rueck: 'Dar tu opinión', wunsch: 'Proponer una idea',
    hilfe: 'Ayuda individual: mis tickets', folgen: 'Seguirme apoya mi trabajo.', unterstuetzen: 'Apoyar',
    liste: 'Funciones experimentales', bitte: 'Pasa el ratón sobre «Experimental» (en el móvil, tócalo): ✓ funciona, ✕ problema.',
    keine: 'Actualmente no hay funciones experimentales.', gegeben: 'Opinión enviada'},
  sr: {neu: 'Ново', experimentell: 'Експериментално', ok: 'Ради код мене', fehler: 'Пријави грешку',
    okTitel: 'Пријавити функцију као тестирану?', fehlerTitel: 'Пријави грешку', wunschTitel: 'Ваша жеља', meldungTitel: 'Ваше мишљење',
    gesendet: 'Ово ће бити послато на meinesmartewelt.de:',
    senden: 'Пошаљи', abbrechen: 'Откажи', schliessen: 'Затвори', danke: 'Хвала, примљено.',
    weg: 'Слање није могуће.', formular: 'Отвори у прегледачу', rueck: 'Пошаљи мишљење', wunsch: 'Предложи жељу',
    hilfe: 'Индивидуална помоћ: моји тикети', folgen: 'Праћење подржава мој рад.', unterstuetzen: 'Подржи',
    liste: 'Експерименталне функције', bitte: 'Пређите мишем преко „Експериментално” (на телефону додирните): ✓ ради, ✕ грешка.',
    keine: 'Тренутно нема експерименталних функција.', gegeben: 'Мишљење послато'},
  'sr-Latn': {neu: 'Novo', experimentell: 'Eksperimentalno', ok: 'Radi kod mene', fehler: 'Prijavi grešku',
    okTitel: 'Prijaviti funkciju kao testiranu?', fehlerTitel: 'Prijavi grešku', wunschTitel: 'Vaša želja', meldungTitel: 'Vaše mišljenje',
    gesendet: 'Ovo će biti poslato na meinesmartewelt.de:',
    senden: 'Pošalji', abbrechen: 'Otkaži', schliessen: 'Zatvori', danke: 'Hvala, primljeno.',
    weg: 'Slanje nije moguće.', formular: 'Otvori u pregledaču', rueck: 'Pošalji mišljenje', wunsch: 'Predloži želju',
    hilfe: 'Individualna pomoć: moji tiketi', folgen: 'Praćenje podržava moj rad.', unterstuetzen: 'Podrži',
    liste: 'Eksperimentalne funkcije', bitte: 'Pređite mišem preko „Eksperimentalno” (na telefonu dodirnite): ✓ radi, ✕ greška.',
    keine: 'Trenutno nema eksperimentalnih funkcija.', gegeben: 'Mišljenje poslato'}};
// Sprache wie in der Karte: sr-Latn bleibt sr-Latn (nicht blind kürzen), sonst Sprachteil, Rückfall Englisch.
const mswSprache = hass => {
  const l = String(hass?.language || '');
  if (/^sr\b/i.test(l)) return /latn/i.test(l) ? 'sr-Latn' : 'sr';
  return ['de', 'nl', 'fr', 'es'].find(x => l.startsWith(x)) || 'en';
};
const mswText = hass => MSW_TEXTE[mswSprache(hass)];

const MSW_STIL = `
.msw-marke{display:inline-flex;position:relative;align-items:center;justify-content:center;min-width:96px;min-height:24px;white-space:nowrap}
.msw-badge{font-size:11px;font-weight:700;border-radius:99px;padding:1px 8px;background:#ed8c2a;color:#1a231c}
.msw-badge.neu{background:#3b6642;color:#fff}
.msw-knopf{width:24px;height:24px;border-radius:50%;border:1px solid currentColor;background:transparent;cursor:pointer;font-weight:700;line-height:1;padding:0}
.msw-knopf.ja{color:var(--success-color,#2e7d32);left:calc(50% - 28px)}.msw-knopf.nein{color:var(--error-color,#c62828);left:calc(50% + 4px)}
.msw-marke>.msw-badge{cursor:pointer}
.msw-marke>.msw-knopf{position:absolute;top:0;visibility:hidden}
.msw-marke.offen>.msw-knopf,.msw-marke:has(>:focus-visible)>.msw-knopf{visibility:visible}
.msw-marke.offen>.msw-badge,.msw-marke:has(>.msw-knopf:focus-visible)>.msw-badge{opacity:0}
@media (hover:hover) and (pointer:fine){.msw-marke:hover>.msw-knopf{visibility:visible}.msw-marke:hover>.msw-badge{opacity:0;pointer-events:none}}
.msw-liste{margin-top:12px;border:1px solid var(--divider-color,#ccc);border-radius:8px;padding:8px 12px;flex-basis:100%}
.msw-liste summary{cursor:pointer;font-weight:700}
.msw-liste h4{margin:12px 0 2px}
.msw-zeile{display:flex;align-items:center;gap:8px;padding:4px 0}
.msw-zeile>span:first-child{flex:1 1 0;min-width:0;overflow-wrap:anywhere}
.msw-zeile small{opacity:.6}
.msw-dialog{border:0;border-radius:12px;padding:20px;width:min(420px,92vw);background:var(--card-background-color,#fff);color:var(--primary-text-color,#212121);white-space:normal;font-weight:400}
.msw-dialog::backdrop{background:rgba(0,0,0,.5)}
.msw-fenster{box-sizing:border-box;width:min(660px,96vw);max-width:96vw;padding:12px}
.msw-fenster iframe{display:block;width:100%;height:min(72vh,820px);border:1px solid var(--divider-color,#ccc);border-radius:8px;background:#fff}
.msw-kopf{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-weight:700}
.msw-welt{margin-top:12px;border:1px solid var(--divider-color,#ccc);border-radius:8px;padding:8px 12px;flex-basis:100%}
.msw-welt summary{cursor:pointer;font-weight:700}
.msw-welt p{margin:8px 0 0}
.msw-welt a{display:inline-flex;align-items:center;gap:6px}
.msw-welt ha-icon{--mdc-icon-size:20px}
.msw-dialog pre{white-space:pre-wrap;font-size:12px;opacity:.8}
.msw-reihe{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.msw-reihe>button,.msw-reihe>a{font:inherit;padding:8px 14px;border-radius:8px;border:1px solid var(--divider-color,#ccc);background:transparent;color:inherit;cursor:pointer;text-decoration:none}
.msw-reihe>button.haupt{background:#3b6642;border-color:#3b6642;color:#fff}`;

function mswEl(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) k.startsWith('on') ? el.addEventListener(k.slice(2), v) : el.setAttribute(k, v);
  el.append(...kinder.filter(x => x !== null && x !== undefined && x !== false));
  return el;
}

const mswUmgebung = hass => hass?.config?.version ? 'Home Assistant ' + hass.config.version : '';
const mswLink = (ziel, ...inhalt) => mswEl('a', {href: ziel, target: '_blank', rel: 'noopener noreferrer'}, ...inhalt);
const mswSymbol = name => mswEl('ha-icon', {icon: name, 'aria-hidden': 'true'});

function mswZeigen(huelle, dialog, info) {
  dialog.addEventListener('cancel', () => setTimeout(() => dialog.remove()));
  dialog.addEventListener('close', () => info?.onClosed?.());
  // Klicks und Tasten bleiben im Fenster, damit Akkordeons darunter nicht umschalten.
  for (const name of ['click', 'keydown']) dialog.addEventListener(name, e => e.stopPropagation());
  huelle.append(dialog);
  dialog.showModal();
}

/* Adresse der Feedback-Seite mit vorausgefüllten Feldern. */
function mswAdresse(info, art) {
  const de = String(info.hass?.language || '').startsWith('de');
  return MSW_ZIEL + '?' + new URLSearchParams({popup: '1', lang: de ? 'de' : 'en', art, projekt: info.projekt,
    version: info.version || '', funktion: info.funktion || '', umgebung: mswUmgebung(info.hass), quelle: 'karte'});
}

/* Rotes Kreuz, Rückmeldung und Wunsch: die Seite selbst in einem Fenster. */
function mswFenster(huelle, info, art) {
  const t = mswText(info.hass), adresse = mswAdresse(info, art);
  const dialog = mswEl('dialog', {class: 'msw-dialog msw-fenster', 'aria-label': t[art + 'Titel']});
  const zu = () => { dialog.close(); dialog.remove(); };
  dialog.append(
    mswEl('div', {class: 'msw-kopf'}, mswEl('span', {}, t[art + 'Titel']),
      mswEl('div', {class: 'msw-reihe', style: 'margin:0'}, mswEl('button', {type: 'button', onclick: zu}, t.schliessen))),
    mswEl('iframe', {src: adresse, title: t[art + 'Titel'], referrerpolicy: 'no-referrer',
      sandbox: 'allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox'}),
    mswEl('div', {class: 'msw-reihe'}, mswLink(adresse, t.formular), mswLink(MSW_TICKETS, t.hilfe)));
  // 0.11: Erst das Absenden lädt die Seite ein zweites Mal. Abbrechen blendet nichts aus.
  let ladungen = 0;
  dialog.querySelector('iframe').addEventListener('load', () => {
    if (art === 'fehler' && ++ladungen === 2) info.onSent?.(info.funktion);
  });
  mswZeigen(huelle, dialog, info);
}

/* Grüner Haken: kurze Rückfrage, was gesendet wird. */
function mswBestaetigen(huelle, info) {
  const t = mswText(info.hass);
  const daten = {art: 'ok', projekt: info.projekt, version: info.version || '', funktion: info.funktion || '',
    umgebung: mswUmgebung(info.hass), quelle: 'karte'};
  const meldung = mswEl('p', {role: 'status'});
  const dialog = mswEl('dialog', {class: 'msw-dialog'});
  const zu = () => { dialog.close(); dialog.remove(); };
  const senden = mswEl('button', {type: 'button', class: 'haupt', onclick: async () => {
    senden.disabled = true;
    try {
      const r = await fetch(MSW_ZIEL, {method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...daten, text: ''}), credentials: 'omit', referrerPolicy: 'no-referrer'});
      if (!r.ok) throw new Error(String(r.status));
      info.onSent?.(info.funktion);
      meldung.textContent = t.danke; senden.remove(); setTimeout(zu, 1500);
    } catch (e) {
      senden.disabled = false;
      meldung.replaceChildren(t.weg + ' ', mswLink(mswAdresse(info, 'ok'), t.formular));
    }
  }}, t.senden);
  const angaben = [daten.projekt, daten.version, daten.funktion, daten.umgebung].filter(Boolean).join('\n');
  dialog.append(mswEl('h3', {}, t.okTitel), mswEl('p', {}, t.gesendet), mswEl('pre', {}, angaben), meldung,
    mswEl('div', {class: 'msw-reihe'}, senden, mswEl('button', {type: 'button', onclick: zu}, t.abbrechen)));
  mswZeigen(huelle, dialog, info);
}

function mswKnopf(huelle, info, art, klasse, zeichen, titel) {
  return mswEl('button', {type: 'button', class: klasse, title: titel, 'aria-label': titel,
    onclick: e => { e.stopPropagation(); e.preventDefault(); (art === 'ok' ? mswBestaetigen : mswFenster)(huelle, info, art); }}, zeichen);
}

function mswMarke(info) {
  const t = mswText(info.hass), art = info.art === 'neu' ? 'neu' : 'experimentell';
  const huelle = mswEl('span', {class: 'msw-marke'}, mswEl('style', {}, MSW_STIL), mswEl('span', {class: 'msw-badge ' + art}, t[art]));
  huelle.append(mswKnopf(huelle, info, 'ok', 'msw-knopf ja', '✓', t.ok), mswKnopf(huelle, info, 'fehler', 'msw-knopf nein', '✕', t.fehler));
  mswAufklappen(huelle);
  return huelle;
}

/* Antippen und Tastatur: Aus dem Badge werden Haken und Kreuz. Gelauscht wird am ganzen Zeichen, weil manche
   Handys „hover“ melden und der Klick dann neben dem Badge landet. */
function mswAufklappen(huelle) {
  const badge = huelle.querySelector('.msw-badge');
  badge.setAttribute('role', 'button');
  badge.setAttribute('tabindex', '0');
  const auf = e => {
    if (e.target.closest('.msw-knopf, dialog')) return;
    e.preventDefault();
    e.stopPropagation();
    huelle.getRootNode().querySelectorAll('.msw-marke.offen').forEach(x => x.classList.remove('offen'));
    huelle.classList.add('offen');
  };
  huelle.addEventListener('click', auf);
  huelle.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') auf(e); });
  // Nur die Maus schließt beim Verlassen; nach dem Antippen bleiben Haken und Kreuz stehen.
  huelle.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') huelle.classList.remove('offen'); });
}

/* Alle experimentellen Funktionen, nach Gruppen, für den Einstellungsbereich. Aufgeklappt.
   info.gegeben (Set): Funktionen mit Rückmeldung in dieser Version bekommen den Vermerk (0.11). */
function mswExperimentell(info) {
  const t = mswText(info.hass), sprache = mswSprache(info.hass);
  const wort = x => typeof x === 'string' ? x : x ? (x[sprache] || x.en || x.de) : '';
  const alle = info.funktionen || [];
  const bereich = mswEl('details', {class: 'msw-liste', open: ''},
    mswEl('summary', {}, t.liste + ' (' + alle.length + ')'), mswEl('p', {}, alle.length ? t.bitte : t.keine));
  const gruppen = new Map();
  for (const f of alle) gruppen.set(wort(f.gruppe), [...(gruppen.get(wort(f.gruppe)) || []), f]);
  for (const [name, liste] of gruppen) {
    if (name) bereich.append(mswEl('h4', {}, name));
    for (const f of liste) bereich.append(mswEl('div', {class: 'msw-zeile', 'data-key': f.key},
      mswEl('span', {}, wort(f.label) || f.key, f.since ? mswEl('small', {}, ' ' + f.since) : null,
        info.gegeben?.has(f.key) ? mswEl('small', {class: 'msw-gegeben'}, ' · ' + t.gegeben) : null),
      mswMarke({...info, art: 'experimentell', funktion: f.key})));
  }
  bereich.addEventListener('click', e => e.stopPropagation());
  return bereich;
}

/* Bereich „Meine smarte Welt“ für den Einstellungsbereich. */
function mswKanal(info) {
  const t = mswText(info.hass);
  const bereich = mswEl('details', {class: 'msw-welt', open: ''}, mswEl('summary', {}, 'Meine smarte Welt'),
    mswEl('p', {}, t.folgen),
    mswEl('div', {class: 'msw-reihe'}, ...MSW_KANAELE.map(([name, symbol, ziel]) => mswLink(ziel, mswSymbol(symbol), name))),
    mswEl('div', {class: 'msw-reihe'}, mswLink(MSW_TICKETS, mswSymbol('mdi:lifebuoy'), t.hilfe),
      mswLink(MSW_UNTERSTUETZEN, mswSymbol('mdi:heart-outline'), t.unterstuetzen)));
  bereich.addEventListener('click', e => e.stopPropagation());
  return bereich;
}

function mswEinstellungen(info) {
  const t = mswText(info.hass);
  const huelle = mswEl('div', {class: 'msw-reihe'}, mswEl('style', {}, MSW_STIL));
  huelle.append(mswKnopf(huelle, info, 'meldung', '', t.rueck, t.rueck), mswKnopf(huelle, info, 'wunsch', '', t.wunsch, t.wunsch));
  if (info.funktionen) huelle.append(mswExperimentell(info));
  huelle.append(mswKanal(info));
  return huelle;
}

/* Anbindung an eine Karte. Die Karte setzt Plätze in ihr HTML:
     <span class="msw-slot" data-msw="schluessel" data-msw-ort="ort"></span>   (Badge einer Funktion, nur bei Registry-Schlüsseln)
     <div class="msw-slot" data-msw-ort="einstellungen"></div>                  (Rückmeldung, Wunsch, Liste, Meine smarte Welt)
   und ruft nach jedem Zeichnen fuellen(wurzel) auf. cfg: {projekt, version, funktionen, neuZeichnen}. */
function mswAnbindung(karte, cfg) {
  const key = cfg.projekt + '_feedback';
  const st = {els: new Map(), sig: '', shown: new Set(), pending: new Set(), loaded: false};
  const info = extra => ({projekt: cfg.projekt, version: cfg.version, hass: karte._hass,
    onSent: k => gesendet(k), onClosed: () => geschlossen(), ...extra});
  const lesen = () => karte._hass?.callWS
    ? karte._hass.callWS({type: 'frontend/get_user_data', key}).then(r => {
        const v = r && r.value;
        return v && v.version === cfg.version && Array.isArray(v.keys) ? v.keys.filter(k => typeof k === 'string') : [];
      })
    : Promise.resolve([]);
  const gesendet = k => {
    if (!k) return;
    st.pending.add(k);
    lesen().catch(() => []).then(keys => {
      const alle = new Set([...keys, ...st.shown, ...st.pending]);
      return karte._hass.callWS({type: 'frontend/set_user_data', key, value: {version: cfg.version, keys: [...alle]}});
    }).catch(() => {});
  };
  // Erst nach dem Schließen des Fensters ausblenden (sonst verschwände das offene Fenster mit).
  const geschlossen = () => {
    st.pending.forEach(k => st.shown.add(k));
    const neu = st.pending.size > 0;
    st.pending.clear();
    if (neu) setTimeout(() => cfg.neuZeichnen && cfg.neuZeichnen());
  };
  const bekannt = k => (cfg.funktionen || []).some(f => f.key === k);
  return {
    // Zeile mit Badge „Experimentell“; leer, wenn die Funktion nicht (mehr) experimentell ist oder schon eine Rückmeldung hat (0.11).
    zeile(k, ort = '') {
      if (!bekannt(k) || st.shown.has(k)) return '';
      return `<span class="msw-slot" style="display:contents" data-msw="${k}" data-msw-ort="${ort}"></span>`;
    },
    einstellungen() { return '<div class="msw-slot" style="display:contents" data-msw-ort="einstellungen"></div>'; },
    laden() {
      if (st.loaded || !karte._hass?.callWS) return;
      st.loaded = true;
      lesen().then(keys => { if (keys.length) { keys.forEach(k => st.shown.add(k)); cfg.neuZeichnen && cfg.neuZeichnen(); } }).catch(() => {});
    },
    fuellen(wurzel) {
      if (!wurzel || !karte._hass) return;
      const sig = mswSprache(karte._hass) + '|' + [...st.shown].sort().join(',');
      if (sig !== st.sig) {
        for (const [id, el] of st.els) if (!el.querySelector('dialog[open]')) st.els.delete(id);
        st.sig = sig;
      }
      wurzel.querySelectorAll('.msw-slot').forEach(slot => {
        const k = slot.dataset.msw || '';
        const id = (slot.dataset.mswOrt || '') + '|' + k;
        let el = st.els.get(id);
        if (!el) {
          el = k ? mswMarke(info({art: 'experimentell', funktion: k}))
                 : mswEinstellungen(info({funktionen: cfg.funktionen || [], gegeben: new Set(st.shown)}));
          st.els.set(id, el);
        }
        if (slot.firstChild !== el || slot.childNodes.length !== 1) slot.replaceChildren(el);
      });
    },
  };
}

// Experimentelle Funktionen: derzeit keine. Die Liste bleibt schlüsselgleich zu EXPERIMENTELL.md und zum Backend leer.
const MSW_PROJEKT = "local_forecast";
const EXPERIMENTAL = [];

const TREND_THRESHOLD = 0.1;
const SMOOTHING_WINDOW = 6;
const POURING_ICON = "mdi:weather-pouring";

const CONDITION_ICONS = {
  "clear-night": "mdi:weather-night",
  cloudy: "mdi:weather-cloudy",
  exceptional: "mdi:alert-circle-outline",
  fog: "mdi:weather-fog",
  hail: "mdi:weather-hail",
  lightning: "mdi:weather-lightning",
  "lightning-rainy": "mdi:weather-lightning-rainy",
  partlycloudy: "mdi:weather-partly-cloudy",
  pouring: POURING_ICON,
  rainy: "mdi:weather-rainy",
  snowy: "mdi:weather-snowy",
  "snowy-rainy": "mdi:weather-snowy-rainy",
  sunny: "mdi:weather-sunny",
  windy: "mdi:weather-windy",
  "windy-variant": "mdi:weather-windy-variant",
};

const MINUS_SIGN = "\u2212";

const numberFormat = (value, digits) =>
  new Intl.NumberFormat("de-DE", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
    .format(value)
    .replace(/^-/, MINUS_SIGN);

const timeFormat = (date) =>
  new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(
    date
  );

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])
  );

/**
 * Gleitender Median über die Druckwerte - nur für die Darstellung. Der Sensor
 * löst feiner auf, als das Wetter sich ändert; der Median entfernt das Zappeln,
 * ohne echte Sprünge abzurunden. Fensterbreite bewusst gerade (siehe README).
 */
const smoothed = (points, window) => {
  if (points.length < window || window < 3) return points;
  const half = Math.floor(window / 2);
  return points.map((point, i) => {
    const from = Math.min(Math.max(0, i - half), points.length - window);
    const slice = points.slice(from, from + window);
    const values = slice.map((p) => p[1]).sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    const median =
      values.length % 2
        ? values[middle]
        : (values[middle - 1] + values[middle]) / 2;
    return [point[0], median];
  });
};

class LocalForecastCard extends HTMLElement {
  constructor() {
    super();
    this._history = null;
    this._historyFetchedAt = 0;
    this._historyPending = false;
    this._forecast = null;
    this._configError = null;
    this._rootBuilt = false;
    this._settingsOpen = false;
    this._msw = mswAnbindung(this, {
      projekt: MSW_PROJEKT, version: CARD_VERSION, funktionen: EXPERIMENTAL,
      neuZeichnen: () => { this._lastHtml = null; this._update(); },
    });
  }

  // --- Konfiguration ----------------------------------------------------

  setConfig(config) {
    if (!config) {
      throw new Error(STRINGS.noEntity);
    }
    // Bewusst KEINE Ausnahme bei fehlender/falscher Entität: die Kartenauswahl
    // ruft setConfig mit einem leeren Stub auf. Eine Ausnahme hier ließe die
    // Vorschau im Ladekreis hängen. Der Mangel wird vermerkt und angezeigt.
    this._configError = null;
    if (!config.entity) {
      this._configError = STRINGS.noEntity;
    } else if (!config.entity.startsWith("weather.")) {
      this._configError = STRINGS.wrongDomain;
    }
    this._config = {
      show_chart: true,
      smooth: true,
      show_forecast: true,
      forecast_style: "band",
      hours: null,
      ...config,
    };
    this._history = null;
    this._historyFetchedAt = 0;
    this._forecast = null;
    if (this._rootBuilt) this._update();
  }

  getCardSize() {
    let size = 2;
    if (this._config && this._config.show_chart) size += 2;
    if (this._config && this._config.show_forecast) size += 1;
    return size;
  }

  static getStubConfig(hass) {
    let entity = "";
    if (hass && hass.states) {
      entity = Object.keys(hass.states).find((id) => id.startsWith("weather.")) || "";
    }
    return { type: "custom:local-forecast-card", entity };
  }

  // --- Lebenszyklus -----------------------------------------------------

  set hass(hass) {
    this._hass = hass;
    this._msw.laden();
    this._maybeFetchHistory();
    this._maybeSubscribeForecast();
    if (this._config && this._config.show_forecast) this._ensureIconElement();
    this._update();
  }

  connectedCallback() {
    this._update();
  }

  disconnectedCallback() {
    if (this._unsubForecast) {
      this._unsubForecast();
      this._unsubForecast = null;
    }
  }

  // --- Grundgerüst ------------------------------------------------------

  _buildRoot() {
    if (this._rootBuilt) return;
    const style = document.createElement("style");
    style.textContent = CARD_STYLE;
    this._card = document.createElement("ha-card");
    this._body = document.createElement("div");
    this._body.className = "lf-body";
    this._card.appendChild(this._body);
    this.appendChild(style);
    this.appendChild(this._card);
    this._card.addEventListener("click", (e) => {
      const g = e.target && e.target.closest ? e.target.closest("[data-lf-gear]") : null;
      if (!g) return;
      this._settingsOpen = !this._settingsOpen;
      this._lastHtml = null;
      this._update();
    });
    this._rootBuilt = true;
  }

  _setBody(html) {
    this._buildRoot();
    if (this._lastHtml === html) return;
    this._lastHtml = html;
    this._body.innerHTML = html;
    this._msw.fuellen(this._body);
  }

  // --- Prognose ---------------------------------------------------------

  async _ensureIconElement() {
    if (this._iconReady || typeof customElements === "undefined") return;
    if (customElements.get("ha-icon")) {
      this._iconReady = true;
      return;
    }
    try {
      const helpers = window.loadCardHelpers
        ? await window.loadCardHelpers()
        : null;
      if (helpers && this._config) {
        const card = await helpers.createCardElement({
          type: "weather-forecast",
          entity: this._config.entity,
        });
        if (card && card.constructor && card.constructor.getConfigElement) {
          card.constructor.getConfigElement();
        }
      }
      await customElements.whenDefined("ha-icon");
    } catch (err) {
      // Zur Not ohne vorgeladenes Icon weiter.
    }
    this._iconReady = true;
    this._lastHtml = null;
    this._update();
  }

  async _maybeSubscribeForecast() {
    if (!this._config || !this._config.show_forecast) return;
    if (this._unsubForecast || this._subscribing) return;
    if (!this._hass || !this._hass.connection) return;
    if (this._configError) return;
    if (!this._hass.states[this._config.entity]) return;

    this._subscribing = true;
    try {
      this._unsubForecast = await this._hass.connection.subscribeMessage(
        (event) => {
          this._forecast = (event && event.forecast) || [];
          this._lastHtml = null;
          this._update();
        },
        {
          type: "weather/subscribe_forecast",
          entity_id: this._config.entity,
          forecast_type: "hourly",
        }
      );
    } catch (err) {
      this._forecast = [];
    } finally {
      this._subscribing = false;
    }
  }

  _forecastSection() {
    if (!this._config.show_forecast || !this._forecast) return "";
    if (!this._forecast.length) {
      return `<div class="lf-section"><div class="lf-hint">${STRINGS.noForecast}</div></div>`;
    }
    const entries = this._forecast
      .map((item) => ({
        when: new Date(item.datetime),
        icon: CONDITION_ICONS[item.condition] || "mdi:help-circle-outline",
        condition: item.condition,
      }))
      .filter((item) => !isNaN(item.when.getTime()));
    if (!entries.length) return "";

    if (this._config.forecast_style === "hourly") {
      const columns = entries
        .map(
          (item) => `
            <div class="lf-hour">
              <div class="lf-hour-time">${timeFormat(item.when)}</div>
              <ha-icon icon="${item.icon}"></ha-icon>
            </div>`
        )
        .join("");
      return `<div class="lf-section"><div class="lf-label">${STRINGS.outlook}</div><div class="lf-hours">${columns}</div></div>`;
    }

    const last = entries[entries.length - 1];
    const uniform = entries.every((item) => item.condition === entries[0].condition);
    return `
      <div class="lf-section">
        <div class="lf-label">${STRINGS.outlook}</div>
        <div class="lf-band">
          <ha-icon class="lf-band-icon" icon="${entries[0].icon}"></ha-icon>
          <div>
            <div class="lf-band-main">${STRINGS.until(timeFormat(last.when))}</div>
            ${uniform ? `<div class="lf-band-sub">${STRINGS.unchanged}</div>` : ""}
          </div>
        </div>
      </div>`;
  }

  // --- Druckverlauf -----------------------------------------------------

  _trendHours(stateObj) {
    if (this._config.hours) return Number(this._config.hours);
    const hours = stateObj.attributes.trend_hours;
    return hours ? Number(hours) : 3;
  }

  async _maybeFetchHistory() {
    if (!this._config || !this._config.show_chart || this._historyPending) return;
    if (this._configError || !this._hass) return;
    const stateObj = this._hass.states[this._config.entity];
    if (!stateObj) return;
    const pressureEntity = stateObj.attributes.pressure_entity_id;
    if (!pressureEntity) return;
    if (Date.now() - this._historyFetchedAt < 120000) return;

    this._historyPending = true;
    try {
      const end = new Date();
      const start = new Date(end.getTime() - this._trendHours(stateObj) * 3600 * 1000);
      const result = await this._hass.callWS({
        type: "history/history_during_period",
        start_time: start.toISOString(),
        end_time: end.toISOString(),
        entity_ids: [pressureEntity],
        minimal_response: true,
        no_attributes: true,
        significant_changes_only: false,
      });
      const raw = (result && result[pressureEntity]) || [];
      const points = [];
      for (const item of raw) {
        const value = parseFloat(item.s !== undefined ? item.s : item.state);
        const stamp = item.lu !== undefined ? item.lu : item.lc;
        const time =
          stamp !== undefined ? stamp * 1000 : new Date(item.last_updated).getTime();
        if (!isNaN(value) && !isNaN(time)) points.push([time, value]);
      }
      points.sort((a, b) => a[0] - b[0]);
      this._history = points;
      this._historyFetchedAt = Date.now();
      this._lastHtml = null;
      this._update();
    } catch (err) {
      this._history = [];
      this._historyFetchedAt = Date.now();
    } finally {
      this._historyPending = false;
    }
  }

  _chartSection(stateObj) {
    const raw = this._history;
    if (!raw)
      return `<div class="lf-hint">${STRINGS.chartLabel} ${STRINGS.loading}</div>`;
    if (raw.length < 2) return `<div class="lf-hint">${STRINGS.noHistory}</div>`;

    const points = this._config.smooth ? smoothed(raw, SMOOTHING_WINDOW) : raw;
    const W = 320,
      H = 88,
      padLeft = 4,
      padRight = 40,
      padTop = 10,
      padBottom = 16;

    const times = points.map((p) => p[0]);
    const values = points.map((p) => p[1]);
    const tMin = Math.min(...times),
      tMax = Math.max(...times);
    let vMin = Math.min(...values),
      vMax = Math.max(...values);
    const span = Math.max(vMax - vMin, 2);
    const mid = (vMax + vMin) / 2;
    vMin = mid - span / 2 - 0.2;
    vMax = mid + span / 2 + 0.2;

    const x = (t) =>
      padLeft + ((t - tMin) / Math.max(tMax - tMin, 1)) * (W - padLeft - padRight);
    const y = (v) => padTop + ((vMax - v) / (vMax - vMin)) * (H - padTop - padBottom);

    const step = vMax - vMin > 8 ? 2 : 1;
    const rules = [];
    for (let v = Math.ceil(vMin / step) * step; v <= vMax; v += step) {
      rules.push(
        `<line class="lf-rule" x1="${padLeft}" y1="${y(v).toFixed(1)}" x2="${(
          W - padRight
        ).toFixed(1)}" y2="${y(v).toFixed(1)}"/>` +
          `<text class="lf-rule-label" x="${(W - padRight + 5).toFixed(1)}" y="${(
            y(v) + 3
          ).toFixed(1)}">${numberFormat(v, 0)}</text>`
      );
    }

    const trace = points
      .map(
        (p, i) => `${i === 0 ? "M" : "L"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`
      )
      .join(" ");

    const trend = Number(stateObj.attributes.pressure_trend);
    let trendLine = "";
    if (!isNaN(trend)) {
      const hoursSpan = (tMax - tMin) / 3600000;
      const vEnd = points[points.length - 1][1];
      const vStart = vEnd - trend * hoursSpan;
      trendLine = `<line class="lf-trend" x1="${x(tMin).toFixed(1)}" y1="${y(
        vStart
      ).toFixed(1)}" x2="${x(tMax).toFixed(1)}" y2="${y(vEnd).toFixed(1)}"/>`;
    }

    const hours = this._trendHours(stateObj);
    return `
      <svg viewBox="0 0 ${W} ${H}" role="img"
           aria-label="${STRINGS.chartLabel}: Luftdruckverlauf der letzten ${hours} Stunden">
        ${rules.join("")}
        ${trendLine}
        <path class="lf-trace" d="${trace}"/>
        <circle class="lf-pen" cx="${x(tMax).toFixed(1)}" cy="${y(
      points[points.length - 1][1]
    ).toFixed(1)}" r="2.6"/>
      </svg>
      <div class="lf-axis"><span>${MINUS_SIGN}${hours} h</span><span>${STRINGS.now}</span></div>`;
  }

  // --- Zusammensetzen ---------------------------------------------------

  _update() {
    if (!this._config) return;
    this._buildRoot();

    if (this._configError) {
      this._setBody(`<div class="lf-hint">${escapeHtml(this._configError)}</div>`);
      return;
    }
    if (!this._hass) {
      this._setBody(`<div class="lf-hint">${STRINGS.chartLabel} ${STRINGS.loading}</div>`);
      return;
    }

    const stateObj = this._hass.states[this._config.entity];
    if (!stateObj) {
      this._setBody(
        `<div class="lf-hint">${escapeHtml(STRINGS.notFound(this._config.entity))}</div>`
      );
      return;
    }

    const attrs = stateObj.attributes;
    const code = attrs.zambretti_code;
    const text = attrs.zambretti_text;
    const trend = Number(attrs.pressure_trend);
    const pressure = Number(attrs.sea_level_pressure);

    if (!code) {
      this._setBody(`<div class="lf-hint">${STRINGS.warmup}</div>`);
      return;
    }

    let arrow = "\u2192",
      trendWord = STRINGS.steady;
    if (trend >= TREND_THRESHOLD) {
      arrow = "\u2197";
      trendWord = STRINGS.rising;
    } else if (trend <= -TREND_THRESHOLD) {
      arrow = "\u2198";
      trendWord = STRINGS.falling;
    }

    const coverage =
      attrs.cloud_coverage !== undefined && attrs.cloud_coverage !== null
        ? " · " + STRINGS.covered(Math.round(Number(attrs.cloud_coverage)))
        : "";
    const temperature =
      attrs.temperature !== undefined && attrs.temperature !== null
        ? `${numberFormat(Number(attrs.temperature), 1)} ${attrs.temperature_unit || "°C"}`
        : "";
    const stateLabel = this._hass.formatEntityState
      ? this._hass.formatEntityState(stateObj)
      : stateObj.state;

    const chart = this._config.show_chart ? this._chartSection(stateObj) : "";

    this._setBody(`
      <div class="lf-head">
        <div class="lf-plate" title="Zambretti-Code ${escapeHtml(code)}">${escapeHtml(
      code
    )}</div>
        <div class="lf-headline">
          <div class="lf-text">${escapeHtml(text)}</div>
          <div class="lf-sub">${escapeHtml(stateLabel)}${
      temperature ? " · " + escapeHtml(temperature) : ""
    }${escapeHtml(coverage)}</div>
        </div>
      </div>
      ${chart}
      ${this._forecastSection()}
      <div class="lf-foot">
        <span class="lf-value">${numberFormat(pressure, 1)} hPa</span>
        <span>${arrow} ${trendWord}, ${numberFormat(trend, 2)} hPa/h</span>
      </div>
      <button class="lf-gear" data-lf-gear type="button" aria-label="${STRINGS.settings}" aria-expanded="${this._settingsOpen}"><ha-icon icon="mdi:cog"></ha-icon></button>
      ${this._settingsOpen ? `<div class="lf-settings"><div class="lf-sub">${STRINGS.settings} · ${STRINGS.cardVersion} ${CARD_VERSION}</div>${this._msw.einstellungen()}</div>` : ""}
    `);
  }
}

const CARD_STYLE = `
  ha-card { padding: 16px; position: relative; }
  .lf-gear { position: absolute; top: 6px; right: 6px; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%;
    background: transparent; color: var(--secondary-text-color); opacity: .55; cursor: pointer; --mdc-icon-size: 18px; }
  .lf-gear:hover, .lf-gear:focus-visible { opacity: 1; }
  .lf-settings { margin-top: 12px; padding-top: 8px; border-top: 1px solid var(--divider-color, #e0e0e0); }
  .lf-head { display: flex; align-items: center; gap: 14px; }
  .lf-plate {
    flex: 0 0 auto; width: 46px; height: 46px;
    display: flex; align-items: center; justify-content: center;
    border: 1px solid var(--divider-color, #e0e0e0); border-radius: 4px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 26px; font-weight: 500; color: var(--primary-text-color);
  }
  .lf-headline { min-width: 0; }
  .lf-text { font-size: 20px; line-height: 1.25; color: var(--primary-text-color); }
  .lf-sub { margin-top: 2px; font-size: 13px; color: var(--secondary-text-color); }
  .lf-body svg { display: block; width: 100%; height: auto; margin-top: 16px; overflow: visible; }
  .lf-rule { stroke: var(--divider-color, #e0e0e0); stroke-width: 1; }
  .lf-rule-label { fill: var(--secondary-text-color); font-size: 9px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .lf-trace { fill: none; stroke: var(--primary-text-color); stroke-width: 1.8;
    stroke-linejoin: round; stroke-linecap: round; }
  .lf-trend { stroke: var(--primary-color, #03a9f4); stroke-width: 1.4; stroke-dasharray: 4 3; }
  .lf-pen { fill: var(--primary-color, #03a9f4); }
  .lf-axis { display: flex; justify-content: space-between; margin-top: 2px;
    font-size: 11px; color: var(--secondary-text-color); }
  .lf-section { margin-top: 14px; padding-top: 12px;
    border-top: 1px solid var(--divider-color, #e0e0e0); }
  .lf-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em;
    color: var(--secondary-text-color); margin-bottom: 8px; }
  .lf-band { display: flex; align-items: center; gap: 12px; }
  .lf-band-icon { --mdc-icon-size: 32px; color: var(--state-icon-color, var(--primary-text-color)); }
  .lf-band-main { font-size: 15px; color: var(--primary-text-color); }
  .lf-band-sub { font-size: 12px; color: var(--secondary-text-color); }
  .lf-hours { display: flex; justify-content: space-between; gap: 4px; }
  .lf-hour { display: flex; flex-direction: column; align-items: center; gap: 4px;
    flex: 1 1 0; min-width: 0; }
  .lf-hour-time { font-size: 11px; color: var(--secondary-text-color);
    font-variant-numeric: tabular-nums; }
  .lf-hour ha-icon { --mdc-icon-size: 24px; color: var(--state-icon-color, var(--primary-text-color)); }
  .lf-foot { display: flex; justify-content: space-between; align-items: baseline;
    gap: 8px; margin-top: 14px; padding-top: 12px;
    border-top: 1px solid var(--divider-color, #e0e0e0);
    font-size: 13px; color: var(--secondary-text-color); }
  .lf-value { font-variant-numeric: tabular-nums; font-size: 15px; color: var(--primary-text-color); }
  .lf-hint { font-size: 14px; line-height: 1.4; color: var(--secondary-text-color); margin-top: 12px; }
  @media (max-width: 380px) {
    .lf-text { font-size: 17px; }
    .lf-plate { width: 40px; height: 40px; font-size: 22px; }
  }
`;

customElements.define("local-forecast-card", LocalForecastCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "local-forecast-card",
  name: "Lokale Wetterprognose",
  description:
    "Zeigt die Zambretti-Prognose mit dem Druckverlauf, aus dem sie berechnet wurde.",
  preview: true,
  documentationURL: "https://github.com/Meine-smarte-Welt/local_forecast",
});

console.info(
  `%c LOCAL-FORECAST-CARD %c ${CARD_VERSION} `,
  "color:white;background:#03a9f4;font-weight:700",
  "color:#03a9f4;background:white;font-weight:700"
);

} // Ende Doppelregistrierungs-Schutz
