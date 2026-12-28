'use strict';

const SLEUTEL = 'wachtlijst-demo-1';
const $ = id => document.getElementById(id);

/* ---- opslag: alleen in dit tabblad ---- */
let staat = lees() || beginstand();
const geschiedenis = [];

function lees() {
  try { return JSON.parse(sessionStorage.getItem(SLEUTEL)); } catch { return null; }
}
function bewaar() {
  try { sessionStorage.setItem(SLEUTEL, JSON.stringify(staat)); } catch { /* privévenster: dan alleen in het geheugen */ }
}
function wijzig(tekst, doe) {
  geschiedenis.push(JSON.stringify(staat));
  if (geschiedenis.length > 50) geschiedenis.shift();
  doe();
  bewaar();
  meld(tekst, true);
}

const beeld = { opgenomen: false, sorteer: 'datum', open: null, zoek: '', status: '', van: '', behandeling: '', locatie: '' };

/* ---- kleine hulpjes ---- */
function el(soort, attrs = {}, ...kinderen) {
  const e = document.createElement(soort);
  for (const [k, w] of Object.entries(attrs)) {
    if (w == null || w === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), w);
    else if (k === 'value') e.value = w;
    else e.setAttribute(k, w === true ? '' : w);
  }
  e.append(...kinderen.flat().filter(k => k != null && k !== false));
  return e;
}
const kort = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const lang = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const toon = (iso, f = kort) => iso ? f.format(utc(iso)) : '';
const aantal = (n, een, meer) => `${n} ${n === 1 ? een : meer}`;
const platte = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const vindStatus = id => staat.statussen.find(s => s.id === id);
const vindGroep = id => GROEPEN.find(g => g.id === id);
const vindClient = id => staat.clienten.find(c => c.id === id);
const naamVan = c => c.naam.trim() || 'Naam nog invullen';

function normTekst(norm) {
  if (!norm) return 'geen termijn';
  const w = { d: ['dag', 'dagen'], w: ['week', 'weken'], m: ['maand', 'maanden'] }[norm[1]];
  return aantal(norm[0], w[0], w[1]);
}
function resterend(iso) {
  if (!iso) return { tekst: 'Geen datum', toon: 'geen' };
  const n = dagenTot(iso);
  if (n < 0) return { tekst: `${aantal(-n, 'dag', 'dagen')} te laat`, toon: 'telaat' };
  if (n === 0) return { tekst: 'Vandaag', toon: 'nu' };
  if (n === 1) return { tekst: 'Morgen', toon: 'nu' };
  return { tekst: `Nog ${n} dagen`, toon: n <= 7 ? 'nu' : 'rustig' };
}
const VAKKEN = [
  ['Uiterste datum verlopen', c => c.uiterste && dagenTot(c.uiterste) < 0],
  ['Binnen 7 dagen', c => c.uiterste && dagenTot(c.uiterste) <= 7],
  ['Binnen 30 dagen', c => c.uiterste && dagenTot(c.uiterste) <= 30],
  ['Later', c => c.uiterste],
  ['Zonder uiterste datum', () => true],
];

/* ---- lijst ---- */
function gefilterd() {
  const woorden = platte(beeld.zoek).split(/\s+/).filter(Boolean);
  return staat.clienten.filter(c => {
    if (c.opgenomen !== beeld.opgenomen) return false;
    if (beeld.status && vindStatus(c.status)?.groep !== beeld.status) return false;
    if (beeld.van && c.van !== beeld.van) return false;
    if (beeld.behandeling && c.behandeling !== beeld.behandeling) return false;
    if (beeld.locatie && !c.locaties.includes(beeld.locatie)) return false;
    const tekst = platte(`${c.naam} ${c.nummer} ${c.casemanager}`);
    return woorden.every(w => tekst.includes(w));
  }).sort((a, b) => {
    const opNaam = a.naam.localeCompare(b.naam, 'nl');
    if (beeld.sorteer === 'naam') return opNaam;
    if (beeld.opgenomen) return b.opname.localeCompare(a.opname) || opNaam;
    return (a.uiterste || '9999').localeCompare(b.uiterste || '9999') || opNaam;
  });
}

function tekenKop() {
  const sorteerknop = (id, tekst) => el('th', { scope: 'col', class: 'k-' + id, 'aria-sort': beeld.sorteer === id ? 'ascending' : null },
    el('button', { type: 'button', 'data-f': 'sorteer-' + id, title: `Sorteer op ${tekst.toLowerCase()}`, onclick: () => { beeld.sorteer = id; teken(); } }, tekst));
  const op = staat.clienten.filter(c => c.opgenomen === beeld.opgenomen);
  $('thead').replaceChildren(el('tr', {},
    sorteerknop('datum', beeld.opgenomen ? 'Opgenomen op' : 'Uiterste datum'),
    sorteerknop('naam', 'Cliënt'),
    el('th', { scope: 'col', class: 'k-status' }, 'Status en classificatie'),
    el('th', { scope: 'col', class: 'k-van' }, 'Wachtlijst'),
    el('th', { scope: 'col', class: 'k-verblijf' }, 'Verblijf'),
    el('th', { scope: 'col', class: 'k-behandeling' }, 'In behandeling'),
    LOCATIES.map(l => {
      const n = op.filter(c => c.locaties.includes(l)).length;
      return el('th', { scope: 'col', class: 'k-loc' + (beeld.locatie === l ? ' gekozen' : '') },
        el('button', {
          type: 'button', 'data-f': 'loc-' + l, 'aria-pressed': String(beeld.locatie === l),
          title: beeld.locatie === l ? 'Toon weer alle locaties' : `Toon alleen ${l}`,
          onclick: () => { beeld.locatie = beeld.locatie === l ? '' : l; teken(); },
        }, l, el('span', { class: 'tel' }, String(n))));
    })));
}

function tekenRij(c) {
  const s = vindStatus(c.status), r = resterend(c.uiterste);
  return el('tr', { class: 'rij' + (beeld.open === c.id ? ' open' : ''), onclick: () => open(c.id) },
    beeld.opgenomen
      ? el('td', { class: 'k-datum' }, el('span', { class: 'dagen rustig' }, toon(c.opname) || 'Geen datum'))
      : el('td', { class: 'k-datum' }, el('span', { class: 'dagen ' + r.toon }, r.tekst), el('span', { class: 'sub' }, toon(c.uiterste))),
    el('td', { class: 'k-naam' },
      el('button', { type: 'button', class: 'naam', 'data-f': 'rij-' + c.id, onclick: e => { e.stopPropagation(); open(c.id); } }, naamVan(c)),
      el('span', { class: 'sub' }, c.nummer)),
    el('td', { class: 'k-status' }, s
      ? [el('span', { class: 'status s-' + s.groep }, vindGroep(s.groep).naam), el('span', { class: 'sub' }, s.naam)]
      : el('span', { class: 'sub' }, 'Nog kiezen')),
    el('td', { class: 'k-van' }, c.van),
    el('td', { class: 'k-verblijf' }, c.verblijf),
    el('td', { class: 'k-behandeling' }, c.behandeling),
    LOCATIES.map(l => {
      const soort = c.voorkeur === l ? 'voorkeur' : c.locaties.includes(l) ? 'ook' : '';
      return el('td', { class: 'k-loc' + (soort ? ' heeft' : '') + (beeld.locatie === l ? ' gekozen' : '') },
        soort && el('span', { class: 'vak ' + soort, title: soort === 'voorkeur' ? `${l}, eerste voorkeur` : l }, l,
          soort === 'voorkeur' && el('span', { class: 'verborgen' }, ', eerste voorkeur')));
    }));
}

function teken() {
  const focus = document.activeElement?.dataset?.f;
  const rijen = gefilterd();
  tekenKop();
  const body = [];
  if (beeld.sorteer === 'datum' && !beeld.opgenomen) {
    let rest = rijen;
    for (const [titel, past] of VAKKEN) {
      const hier = rest.filter(past);
      rest = rest.filter(c => !hier.includes(c));
      if (!hier.length) continue;
      body.push(el('tr', { class: 'vakkop' }, el('th', { colspan: 6 + LOCATIES.length, scope: 'colgroup' }, titel, el('span', {}, String(hier.length)))));
      body.push(...hier.map(tekenRij));
    }
  } else body.push(...rijen.map(tekenRij));
  $('tbody').replaceChildren(...body);

  const filter = beeld.status || beeld.van || beeld.behandeling || beeld.locatie || beeld.zoek;
  $('tabel').classList.toggle('niets', !rijen.length);
  $('leeg').hidden = !!rijen.length;
  $('leeg').textContent = filter
    ? 'Geen cliënten gevonden. Pas je zoekwoord aan of wis de filters.'
    : beeld.opgenomen ? 'Nog niemand opgenomen. Verplaats een cliënt hierheen vanaf de cliëntkaart.' : 'De wachtlijst is leeg. Voeg een cliënt toe om te beginnen.';
  $('wis').hidden = !filter;
  $('n-wacht').textContent = staat.clienten.filter(c => !c.opgenomen).length;
  $('n-opgenomen').textContent = staat.clienten.filter(c => c.opgenomen).length;
  $('tab-wacht').setAttribute('aria-pressed', String(!beeld.opgenomen));
  $('tab-opgenomen').setAttribute('aria-pressed', String(beeld.opgenomen));
  tekenFilters();
  if (focus) document.querySelector(`[data-f="${focus}"]`)?.focus({ preventScroll: true });
}

function tekenFilters() {
  const vul = (id, veld, opties) => {
    $(id).replaceChildren(el('option', { value: '' }, 'Alle'), ...opties.map(([w, t]) => el('option', { value: w }, t)));
    $(id).value = beeld[veld];
    if ($(id).selectedIndex < 0) { beeld[veld] = ''; $(id).value = ''; }
    $(id).classList.toggle('actief', !!beeld[veld]);
  };
  vul('f-status', 'status', GROEPEN.map(g => [g.id, g.naam]));
  vul('f-van', 'van', staat.keuzes.van.map(w => [w, w]));
  vul('f-behandeling', 'behandeling', staat.keuzes.behandeling.map(w => [w, w]));
  vul('f-locatie', 'locatie', LOCATIES.map(w => [w, w]));
}

/* ---- cliëntkaart ---- */
function opruimen() {
  const c = vindClient(beeld.open);
  if (c?.nieuw && !c.naam.trim() && !c.nummer.trim() && !c.notities.length) {
    staat.clienten = staat.clienten.filter(x => x !== c);
    bewaar();
  }
}
function open(id) {
  if (beeld.open !== id) opruimen();
  beeld.open = id;
  teken();
  tekenKaart();
  $('kaart').scrollTop = 0;
  $('kaart-titel').focus({ preventScroll: true });
}
function sluit() {
  const id = beeld.open;
  opruimen();
  beeld.open = null;
  teken();
  tekenKaart();
  document.querySelector(`[data-f="rij-${id}"]`)?.focus();
}

function veld(c, sleutel, label, soort, opties = {}) {
  const id = 'v-' + sleutel;
  const zet = w => {
    if (w === c[sleutel]) return;
    wijzig(`${label} aangepast`, () => { c[sleutel] = w; });
    teken(); tekenKaartKop(c); tekenNorm(c);
  };
  let invoer;
  if (soort === 'keuze') {
    const lijst = staat.keuzes[sleutel];
    const extra = c[sleutel] && !lijst.includes(c[sleutel]) ? [c[sleutel]] : [];
    invoer = el('select', { id, onchange: e => zet(e.target.value) },
      el('option', { value: '' }, 'Nog kiezen'), [...lijst, ...extra].map(w => el('option', { value: w }, w)));
    invoer.value = c[sleutel];
  } else if (soort === 'status') {
    invoer = el('select', { id, onchange: e => zet(e.target.value) }, el('option', { value: '' }, 'Nog kiezen'),
      GROEPEN.map(g => el('optgroup', { label: g.naam }, staat.statussen.filter(s => s.groep === g.id)
        .map(s => el('option', { value: s.id }, `${g.naam}: ${s.naam}`)))));
    invoer.value = c[sleutel];
  } else if (soort === 'tekstvak') {
    invoer = el('textarea', { id, rows: 3, value: c[sleutel], onchange: e => zet(e.target.value) });
  } else if (soort === 'date') {
    invoer = datumveld(id, label, c[sleutel], zet);
  } else {
    invoer = el('input', { id, type: 'text', value: c[sleutel], autocomplete: 'off', onchange: e => zet(e.target.value) });
  }
  return el('div', { class: 'veld' + (opties.breed ? ' breed' : '') }, el('label', { for: id }, label), invoer, opties.onder);
}

/* Eigen datumveld: toont altijd dd-mm-jjjj, ook in een browser die niet op Nederlands staat. */
const nlDatum = iso => iso ? iso.split('-').reverse().join('-') : '';
function leesDatum(tekst) {
  const m = tekst.trim().match(/^(\d{1,2})[-/. ](\d{1,2})(?:[-/. ](\d{4}|\d{2}))?$/);
  if (!m) return null;
  const jaar = m[3] ? Number(m[3].length === 2 ? '20' + m[3] : m[3]) : Number(vandaag().slice(0, 4));
  const d = new Date(Date.UTC(jaar, m[2] - 1, m[1]));
  return jaar >= 1900 && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === Number(m[1]) ? isoVan(d) : null;
}
function datumveld(id, label, waarde, zet) {
  const fout = el('p', { class: 'fout', id: id + '-fout', hidden: true }, 'Vul een datum in zoals 31-12-2026.');
  const neem = iso => { tekst.value = nlDatum(iso); kiezer.value = iso; fout.hidden = true; tekst.removeAttribute('aria-invalid'); zet(iso); };
  const tekst = el('input', { id, type: 'text', value: nlDatum(waarde), placeholder: 'dd-mm-jjjj', autocomplete: 'off', 'aria-describedby': id + '-fout', onchange: () => {
    const iso = tekst.value.trim() ? leesDatum(tekst.value) : '';
    if (iso === null) { fout.hidden = false; tekst.setAttribute('aria-invalid', 'true'); } else neem(iso);
  } });
  const kiezer = el('input', { type: 'date', class: 'kiezer', value: waarde, tabindex: '-1', 'aria-hidden': 'true', onchange: () => neem(kiezer.value) });
  return [el('div', { class: 'datumvak' }, tekst, kiezer,
    el('button', { type: 'button', 'aria-label': `Kies ${label.toLowerCase()} in de kalender`, onclick: () => { try { kiezer.showPicker(); } catch { tekst.focus(); } } })), fout];
}

function tekenKaartKop(c) {
  const r = resterend(c.uiterste), s = vindStatus(c.status);
  $('kaart-titel').textContent = naamVan(c);
  $('kaart-regel').replaceChildren(...(c.opgenomen
    ? [el('span', { class: 'dagen rustig' }, c.opname ? `Opgenomen op ${toon(c.opname, lang)}` : 'Opgenomen')]
    : [s && el('span', { class: 'status s-' + s.groep }, vindGroep(s.groep).naam),
      el('span', { class: 'dagen ' + r.toon }, c.uiterste ? `${r.tekst}, uiterlijk ${toon(c.uiterste)}` : 'Nog geen uiterste datum')].filter(Boolean)));
}

function tekenNorm(c) {
  const vak = $('norm'), s = vindStatus(c.status);
  const voorstel = s && plusNorm(c.statusDatum, s.norm);
  if (!s?.norm) vak.replaceChildren(s ? 'Voor deze classificatie geldt geen termijn.' : 'Kies een status om de termijn te zien.');
  else if (!voorstel) vak.replaceChildren(`De termijn is ${normTekst(s.norm)}. Vul de ingangsdatum in voor een voorstel.`);
  else if (voorstel === c.uiterste) vak.replaceChildren(`Klopt met de termijn van ${normTekst(s.norm)}.`);
  else vak.replaceChildren(`Termijn is ${normTekst(s.norm)}: ${toon(voorstel, lang)}. `,
    el('button', { type: 'button', class: 'tekstknop', onclick: () => {
      wijzig('Uiterste plaatsingsdatum aangepast', () => { c.uiterste = voorstel; });
      $('v-uiterste').value = nlDatum(voorstel);
      teken(); tekenKaartKop(c); tekenNorm(c); $('v-uiterste').focus();
    } }, 'Datum overnemen'));
}

function tekenLocaties(c) {
  const vink = l => el('label', { class: 'vink' },
    el('input', { type: 'checkbox', checked: c.locaties.includes(l), 'data-f': 'vink-' + l, onchange: e => {
      const aan = e.target.checked;
      wijzig(aan ? `${l} toegevoegd` : `${l} weggehaald`, () => {
        c.locaties = LOCATIES.filter(x => x === l ? aan : c.locaties.includes(x));
        if (!c.locaties.includes(c.voorkeur)) c.voorkeur = '';
      });
      teken(); tekenLocaties(c);
      document.querySelector(`[data-f="vink-${l}"]`).focus();
    } }), l);
  const kies = el('select', { id: 'v-voorkeur', onchange: e => {
    const l = e.target.value;
    wijzig('Eerste voorkeur aangepast', () => {
      c.voorkeur = l;
      if (l && !c.locaties.includes(l)) c.locaties = LOCATIES.filter(x => x === l || c.locaties.includes(x));
    });
    teken(); tekenLocaties(c); $('v-voorkeur').focus();
  } }, el('option', { value: '' }, 'Geen voorkeur'), LOCATIES.map(l => el('option', { value: l }, l)));
  kies.value = c.voorkeur;
  $('locaties').replaceChildren(
    el('div', { class: 'veld' }, el('label', { for: 'v-voorkeur' }, 'Eerste voorkeur'), kies),
    el('fieldset', { class: 'vinkjes breed' }, el('legend', {}, 'Staat op de lijst voor'), LOCATIES.map(vink)));
}

function tekenNotities(c) {
  const gesorteerd = c.notities.map((n, i) => ({ n, i })).sort((a, b) => b.n.datum.localeCompare(a.n.datum) || b.i - a.i);
  const wanneer = iso => { const d = -dagenTot(iso); return d === 0 ? 'Vandaag' : d === 1 ? 'Gisteren' : toon(iso, lang); };
  $('notities').replaceChildren(...(gesorteerd.length
    ? gesorteerd.map(({ n, i }) => el('li', {},
      el('div', { class: 'notitiekop' }, el('time', { datetime: n.datum }, wanneer(n.datum)),
        el('button', { type: 'button', class: 'tekstknop', 'aria-label': `Notitie van ${wanneer(n.datum)} verwijderen`, onclick: () => {
          wijzig('Belnotitie verwijderd', () => { c.notities.splice(i, 1); });
          tekenNotities(c); $('v-notitie').focus();
        } }, 'Verwijderen')),
      el('p', {}, n.tekst)))
    : [el('li', { class: 'stil' }, 'Nog geen belnotities.')]));
}

function tekenKaart() {
  const c = vindClient(beeld.open), k = $('kaart');
  k.hidden = !c;
  $('werk').classList.toggle('met-kaart', !!c);
  if (!c) { k.replaceChildren(); return; }

  const notitie = el('textarea', { id: 'v-notitie', rows: 2, placeholder: 'Wie heb je gesproken en wat is er afgesproken?' });
  const voegToe = () => {
    const tekst = notitie.value.trim();
    if (!tekst) { notitie.focus(); return; }
    wijzig('Belnotitie toegevoegd', () => { c.notities.push({ datum: vandaag(), tekst }); });
    notitie.value = '';
    tekenNotities(c);
    notitie.focus();
  };
  notitie.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); voegToe(); } });

  const verplaats = () => {
    const naar = !c.opgenomen;
    wijzig(naar ? `${naamVan(c)} staat nu bij Opgenomen` : `${naamVan(c)} staat weer op de wachtlijst`, () => {
      c.opgenomen = naar;
      if (naar && !c.opname) c.opname = vandaag();
    });
    beeld.open = null;
    teken(); tekenKaart(); $('tabelvak').focus();
  };

  k.replaceChildren(
    el('div', { class: 'kaartkop' },
      el('div', {}, el('h2', { id: 'kaart-titel', tabindex: '-1' }), el('p', { id: 'kaart-regel' })),
      el('button', { type: 'button', class: 'knop', onclick: sluit }, 'Sluiten')),
    el('section', {}, el('h3', {}, 'Belnotities'),
      el('label', { class: 'verborgen', for: 'v-notitie' }, 'Nieuwe belnotitie'), notitie,
      el('button', { type: 'button', class: 'knop', onclick: voegToe }, 'Notitie toevoegen'),
      el('ul', { id: 'notities' })),
    el('section', {}, el('h3', {}, 'Wachtlijst'), el('div', { class: 'velden' },
      veld(c, 'status', 'Status en classificatie', 'status', { breed: true }),
      veld(c, 'statusDatum', 'Datum urgent/actief/intern', 'date'),
      veld(c, 'uiterste', 'Uiterste plaatsingsdatum', 'date'),
      el('p', { id: 'norm', class: 'breed' }),
      veld(c, 'behandeling', 'In behandeling status', 'keuze'),
      veld(c, 'van', 'Op wachtlijst van', 'keuze'),
      veld(c, 'beheer', 'Wachtlijstbeheer', 'keuze'),
      veld(c, 'dossierhouder', 'Andere dossierhouder', 'text'))),
    el('section', {}, el('h3', {}, 'Locaties'), el('div', { class: 'velden', id: 'locaties' })),
    el('section', {}, el('h3', {}, 'Cliënt en zorg'), el('div', { class: 'velden' },
      veld(c, 'naam', 'Naam patiënt', 'text'),
      veld(c, 'nummer', 'Cliëntnummer', 'text'),
      veld(c, 'verblijf', 'Verblijf', 'keuze'),
      veld(c, 'casemanager', 'Casemanager', 'text'),
      veld(c, 'wlz', 'WLZ', 'keuze'),
      veld(c, 'wzd', 'WZD', 'keuze'),
      veld(c, 'toelichting', 'Toelichting', 'tekstvak', { breed: true }),
      veld(c, 'opmerking', 'Opmerking', 'tekstvak', { breed: true }))),
    el('section', {}, el('h3', {}, 'Opname'), el('div', { class: 'velden' },
      veld(c, 'opname', 'Datum van opname', 'date'),
      el('div', { class: 'veld onderaan' }, el('button', { type: 'button', class: 'knop hoofd', onclick: verplaats },
        c.opgenomen ? 'Terug naar de wachtlijst' : 'Verplaats naar Opgenomen')))),
    el('div', { class: 'kaartvoet' }, el('button', { type: 'button', class: 'tekstknop gevaar', onclick: () => {
      wijzig(`${naamVan(c)} verwijderd`, () => { staat.clienten = staat.clienten.filter(x => x.id !== c.id); });
      beeld.open = null; teken(); tekenKaart(); $('tabelvak').focus();
    } }, 'Cliënt verwijderen')));
  tekenKaartKop(c); tekenNorm(c); tekenLocaties(c); tekenNotities(c);
}

function nieuweClient() {
  opruimen();
  const c = {
    id: 'n' + staat.volgende++, nieuw: true, naam: '', nummer: '', status: '', statusDatum: vandaag(), uiterste: '', behandeling: staat.keuzes.behandeling[0] || '',
    opname: '', van: '', beheer: '', verblijf: '', toelichting: '', wlz: '', wzd: '', casemanager: '', opmerking: '',
    voorkeur: '', dossierhouder: '', locaties: [], notities: [], opgenomen: false,
  };
  staat.clienten.push(c);
  bewaar();
  wisFilters();
  beeld.opgenomen = false;
  beeld.open = c.id;
  teken(); tekenKaart();
  $('kaart').scrollTop = 0;
  $('v-naam').focus();
}

/* ---- keuzelijsten aanpassen ---- */
const NAMEN = { statussen: 'Status en classificatie', behandeling: 'In behandeling status', van: 'Op wachtlijst van', beheer: 'Wachtlijstbeheer', verblijf: 'Verblijf', wlz: 'WLZ', wzd: 'WZD' };
const NORMEN = [null, [1, 'd'], [5, 'd'], [2, 'w'], [4, 'w'], [6, 'w'], [13, 'w'], [6, 'm'], [12, 'm']];

function openKeuzelijsten() {
  const d = $('dialoog');
  const kopie = { statussen: staat.statussen.map(s => ({ ...s })) };
  for (const [k, l] of Object.entries(staat.keuzes)) kopie[k] = l.map(w => ({ oud: w, naam: w }));
  let nu = 'statussen';

  const gebruik = r => staat.clienten.filter(c => nu === 'statussen' ? c.status === r.id : r.oud != null && c[nu] === r.oud).length;
  const rijen = el('ul', { class: 'keuzerijen' });
  const uitleg = el('p', { class: 'stil' });

  const tekenRijen = focusLaatste => {
    uitleg.textContent = nu === 'statussen'
      ? 'De termijnen komen uit het Voorschrift Zorgtoewijzing 2026 (tabel 9, V&V). De app stelt er een uiterste plaatsingsdatum mee voor.'
      : 'Een nieuwe naam wordt meteen aangepast bij alle cliënten die deze keuze hebben.';
    rijen.replaceChildren(...kopie[nu].map((r, i) => {
      const n = gebruik(r);
      return el('li', { class: nu === 'statussen' ? 'met-norm' : null },
        nu === 'statussen' && kiesUit(GROEPEN.map(g => [g.id, g.naam]), r.groep, w => { r.groep = w; }, 'Status'),
        el('input', { type: 'text', value: r.naam, 'aria-label': 'Naam van de keuze', oninput: e => { r.naam = e.target.value; } }),
        nu === 'statussen' && kiesUit(NORMEN.map(x => [JSON.stringify(x), normTekst(x)]), JSON.stringify(r.norm), w => { r.norm = JSON.parse(w); }, 'Termijn'),
        el('button', { type: 'button', class: 'tekstknop', disabled: n > 0, title: n ? 'Kies bij deze cliënten eerst iets anders' : null,
          onclick: () => { kopie[nu].splice(i, 1); tekenRijen(); } }, n ? `Bij ${aantal(n, 'cliënt', 'cliënten')}` : 'Verwijderen'));
    }));
    if (focusLaatste) rijen.querySelector('li:last-child input').focus();
  };
  function kiesUit(opties, waarde, zet, label) {
    const s = el('select', { 'aria-label': label, onchange: e => zet(e.target.value) }, opties.map(([w, t]) => el('option', { value: w }, t)));
    s.value = waarde;
    return s;
  }
  const welke = el('select', { id: 'welke-lijst', onchange: e => { nu = e.target.value; tekenRijen(); } },
    Object.entries(NAMEN).map(([w, t]) => el('option', { value: w }, t)));

  d.replaceChildren(
    el('h2', { id: 'dialoog-titel' }, 'Keuzelijsten'),
    el('div', { class: 'veld' }, el('label', { for: 'welke-lijst' }, 'Welke lijst wil je aanpassen?'), welke),
    uitleg, rijen,
    el('button', { type: 'button', class: 'knop', onclick: () => {
      kopie[nu].push(nu === 'statussen' ? { id: 'e' + staat.volgende++, groep: 'actief', naam: '', norm: null } : { oud: null, naam: '' });
      tekenRijen(true);
    } }, 'Keuze toevoegen'),
    el('div', { class: 'dialoogvoet' },
      el('button', { type: 'button', class: 'knop', onclick: () => d.close() }, 'Annuleren'),
      el('button', { type: 'button', class: 'knop hoofd', onclick: () => {
        wijzig('Keuzelijsten opgeslagen', () => {
          const oudeNaam = r => vindStatus(r.id)?.naam;
          staat.statussen = kopie.statussen.map(r => ({ ...r, naam: r.naam.trim() || oudeNaam(r) || '' })).filter(r => r.naam);
          for (const k of Object.keys(staat.keuzes)) {
            const nieuw = kopie[k].map(r => ({ oud: r.oud, naam: r.naam.trim() || r.oud || '' })).filter(r => r.naam);
            const naar = new Map(nieuw.filter(r => r.oud != null).map(r => [r.oud, r.naam]));
            for (const c of staat.clienten) if (naar.has(c[k])) c[k] = naar.get(c[k]);
            staat.keuzes[k] = [...new Set(nieuw.map(r => r.naam))];
          }
        });
        d.close(); teken(); tekenKaart();
      } }, 'Opslaan')));
  tekenRijen();
  d.showModal();
}

/* ---- Excel ---- */
function naarExcel() {
  const rijen = gefilterd();
  const statusTekst = c => { const s = vindStatus(c.status); return s ? `${vindGroep(s.groep).naam}: ${s.naam}` : ''; };
  const k = [
    ['In behandeling status', 18, c => c.behandeling], ['Datum van opname', 13, c => c.opname, true], ['Op wachtlijst van', 13, c => c.van],
    ['Wachtlijstbeheer', 18, c => c.beheer], ['Naam patiënt', 22, c => c.naam], ['Cliëntnummer', 13, c => c.nummer], ['Verblijf', 17, c => c.verblijf],
    ['Toelichting', 38, c => c.toelichting], ['WLZ', 9, c => c.wlz], ['Status en classificatie', 38, statusTekst],
    ['Datum urgent/actief/intern', 15, c => c.statusDatum, true], ['Uiterste plaatsingsdatum', 15, c => c.uiterste, true], ['WZD', 18, c => c.wzd],
    ['Casemanager', 17, c => c.casemanager], ['Opmerking', 34, c => c.opmerking], ['Eerste voorkeur', 11, c => c.voorkeur],
    ['Andere dossierhouder', 21, c => c.dossierhouder],
    ...LOCATIES.map(l => [l, 6, c => c.locaties.includes(l) ? 'x' : '']),
    ['Belnotities', 60, c => [...c.notities].sort((a, b) => b.datum.localeCompare(a.datum)).map(n => `${toon(n.datum)}: ${n.tekst}`).join('\n')],
  ];
  const blad = beeld.opgenomen ? 'Opgenomen' : 'Wachtlijst';
  const naam = `${blad.toLowerCase()}-demo-${vandaag()}.xlsx`;
  const url = URL.createObjectURL(maakXlsx(blad, k.map(([kop, breed, , datum]) => ({ kop, breed, datum })), rijen.map(c => k.map(x => x[2](c)))));
  const a = el('a', { href: url, download: naam });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  meld(`${aantal(rijen.length, 'cliënt', 'cliënten')} opgeslagen in ${naam}`);
}

/* ---- meldingen en ongedaan maken ---- */
let wekker;
function meld(tekst, terug, knoptekst = 'Ongedaan maken') {
  $('melding-tekst').textContent = tekst;
  $('ongedaan').hidden = !terug;
  $('ongedaan').textContent = knoptekst;
  $('melding').hidden = false;
  clearTimeout(wekker);
  wekker = setTimeout(() => { $('melding').hidden = true; }, 8000);
}
function ongedaan() {
  const vorige = geschiedenis.pop();
  if (!vorige) return;
  staat = JSON.parse(vorige);
  bewaar();
  if (!vindClient(beeld.open)) beeld.open = null;
  teken(); tekenKaart();
  meld('Wijziging ongedaan gemaakt', geschiedenis.length > 0, 'Nog een stap terug');
}

function wisFilters() {
  Object.assign(beeld, { zoek: '', status: '', van: '', behandeling: '', locatie: '' });
  $('zoek').value = '';
}

/* ---- knoppen ---- */
$('zoek').addEventListener('input', e => { beeld.zoek = e.target.value; teken(); });
for (const [id, v] of [['f-status', 'status'], ['f-van', 'van'], ['f-behandeling', 'behandeling'], ['f-locatie', 'locatie']])
  $(id).addEventListener('change', e => { beeld[v] = e.target.value; teken(); });
$('wis').addEventListener('click', () => { wisFilters(); teken(); $('zoek').focus(); });
$('tab-wacht').addEventListener('click', () => { opruimen(); Object.assign(beeld, { opgenomen: false, open: null }); teken(); tekenKaart(); });
$('tab-opgenomen').addEventListener('click', () => { opruimen(); Object.assign(beeld, { opgenomen: true, open: null }); teken(); tekenKaart(); });
$('toevoegen').addEventListener('click', nieuweClient);
$('keuzelijsten').addEventListener('click', openKeuzelijsten);
$('excel').addEventListener('click', naarExcel);
$('ongedaan').addEventListener('click', ongedaan);
$('opnieuw').addEventListener('click', () => {
  wijzig('De demo staat weer op het begin', () => { staat = beginstand(); });
  wisFilters();
  Object.assign(beeld, { opgenomen: false, open: null, sorteer: 'datum' });
  teken(); tekenKaart();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && beeld.open && !$('dialoog').open) sluit();
});

teken();
