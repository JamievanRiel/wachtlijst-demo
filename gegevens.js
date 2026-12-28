'use strict';
/* Voorbeeldgegevens. Alle cliënten, nummers en organisaties zijn verzonnen. */

const LOCATIES = ['VL', 'WB', 'PPP', 'SH', 'OH', 'BH', 'HtS', 'NS', 'HM', 'HR', 'KKW'];

const GROEPEN = [
  { id: 'urgent',   naam: 'Urgent plaatsen' },
  { id: 'actief',   naam: 'Actief plaatsen' },
  { id: 'intern',   naam: 'Intern' },
  { id: 'voorkeur', naam: 'Wacht op voorkeur' },
  { id: 'voorzorg', naam: 'Wacht uit voorzorg' },
];

/* Classificaties en streefnormen voor V&V: Voorschrift Zorgtoewijzing 2026, tabel 9.
   'Intern' staat niet in het voorschrift en is een aanname. Norm: [aantal, 'd' | 'w' | 'm']. */
const STATUSSEN = [
  ['u-crisisbed', 'urgent', 'Geen crisisbed beschikbaar', [1, 'd']],
  ['u-ptz-in', 'urgent', 'PTZ, instroom', [5, 'd']],
  ['u-ptz-door', 'urgent', 'PTZ, doorstroom', [4, 'w']],
  ['u-28a', 'urgent', 'Wzd art. 28a', [5, 'd']],
  ['u-door-crisis', 'urgent', 'Doorstroom crisisbed', [4, 'w']],
  ['u-rm-aanvraag', 'urgent', 'RM aangevraagd', [6, 'w']],
  ['u-rm', 'urgent', 'RM afgegeven', [4, 'w']],
  ['u-grz', 'urgent', 'Doorstroom GRZ', [4, 'w']],
  ['u-elv', 'urgent', 'Doorstroom ELV', [4, 'w']],
  ['u-zh', 'urgent', 'Doorstroom ziekenhuis', [4, 'w']],
  ['u-ggz', 'urgent', 'Doorstroom klinische GGZ', [4, 'w']],
  ['a-crisis', 'actief', 'Dreigende crisis thuis', [6, 'w']],
  ['a-passend', 'actief', 'Niet passende zorg(aanbieder)', [6, 'w']],
  ['a-andere', 'actief', 'Tijdelijk andere aanbieder bespreekbaar', [6, 'm']],
  ['a-voorkeur', 'actief', 'Voorkeuraanbieder leidend', [6, 'm']],
  ['i-verhuizing', 'intern', 'Verhuizing binnen de organisatie', null],
  ['v-spec', 'voorkeur', 'Specifieke locatie/gespecialiseerde zorg', [12, 'm']],
  ['v-vpt', 'voorkeur', 'Doorstroom geclusterd wonen VPT', [12, 'm']],
  ['v-logeren', 'voorkeur', 'Logeren', [12, 'm']],
  ['v-geo', 'voorkeur', 'Specifieke geografische redenen', [12, 'm']],
  ['v-woon', 'voorkeur', 'Specifieke locatie/woonwens', [12, 'm']],
  ['v-partner', 'voorkeur', 'Partneropname', [12, 'm']],
  ['v-geen', 'voorkeur', 'Geen aanvullende wens(en)', [12, 'm']],
  ['z-woon', 'voorzorg', 'Specifieke locatie/woonwens', null],
  ['z-partner', 'voorzorg', 'Partneropname', null],
  ['z-geen', 'voorzorg', 'Geen aanvullende wens(en)', null],
].map(([id, groep, naam, norm]) => ({ id, groep, naam, norm }));

const KEUZES = {
  behandeling: ['Nieuw', 'In behandeling', 'Wacht op informatie', 'Aanbod gedaan', 'On hold'],
  van: ['PG', 'Somatiek'],
  beheer: ['Eigen organisatie', 'Andere aanbieder', 'Zorgkantoor'],
  verblijf: ['Thuis', 'Bij familie', 'Ziekenhuis', 'GRZ', 'ELV', 'Crisisbed', 'Andere instelling', 'Eigen locatie'],
  wlz: ['VV 4', 'VV 5', 'VV 6', 'VV 7', 'VV 8', 'VV 10', 'Aangevraagd bij CIZ'],
  wzd: ['Niet van toepassing', 'Art. 21', 'RM', 'IBS'],
};

/* naam, status, dagen geleden ingegaan, wachtlijst van, WLZ, verblijf, WZD, in behandeling, dossierhouder elders,
   casemanager, locaties (de eerste is de voorkeur), toelichting, opmerking, notities [dagen geleden, tekst] */
const VOORBEELD = [
  ['Wilgenhof, J.', 'u-zh', 31, 'PG', 'VV 5', 'Ziekenhuis', 'Art. 21', 'In behandeling', '', 'M. Lindeboom', 'WB SH HM',
    'Opname na val thuis. Kan niet terug naar huis.', 'Dochter is eerste contactpersoon.',
    [[2, 'Transferverpleegkundige gebeld. Mevrouw is uitbehandeld, ze vragen elke dag naar een plek.'], [6, 'Dochter gebeld. SH en HM mogen ook als het sneller gaat.']]],
  ['Duinroos, M.', 'a-crisis', 44, 'PG', 'VV 5', 'Thuis', 'Art. 21', 'In behandeling', '', 'T. Vlierbes', 'SH VL OH',
    'Echtgenoot is overbelast. Dwaalt ’s nachts.', '', [[4, 'Casemanager gebeld. Nachten zijn zwaar, thuiszorg is opgehoogd.']]],
  ['Zandkasteel, P.', 'u-ptz-in', 3, 'Somatiek', 'VV 10', 'Thuis', 'Niet van toepassing', 'Aanbod gedaan', '', 'R. Berkenlaan', 'KKW HR',
    'Palliatief terminale zorg.', 'Familie wil graag een kamer op de begane grond.', [[0, 'Kamer in KKW besproken met zoon. Hij belt morgen terug.']]],
  ['Kersenbloem, A.', 'u-rm', 23, 'PG', 'VV 7', 'Crisisbed', 'RM', 'In behandeling', '', 'M. Lindeboom', 'WB',
    'RM is afgegeven, gesloten afdeling nodig.', '', [[8, 'Crisisafdeling laat weten dat de plek tot eind volgende week beschikbaar is.']]],
  ['Regenboog, H.', 'u-grz', 20, 'Somatiek', 'VV 6', 'GRZ', 'Niet van toepassing', 'In behandeling', '', 'S. Hazelaar', 'NS HR BH',
    'Revalidatie loopt af.', 'Heeft een elektrische rolstoel, let op de deurbreedte.', [[5, 'GRZ gebeld. Ontslag staat gepland, datum schuift nog.']]],
  ['Klaproos, W.', 'u-elv', 12, 'Somatiek', 'VV 6', 'ELV', 'Niet van toepassing', 'Wacht op informatie', '', 'R. Berkenlaan', 'HM NS',
    'Kan niet meer zelfstandig wonen.', '', [[3, 'Medicatieoverzicht en zorgplan opgevraagd bij ELV.']]],
  ['Vuurtoren, C.', 'a-passend', 26, 'PG', 'VV 7', 'Andere instelling', 'Art. 21', 'In behandeling', 'Zorggroep Voorbeeld', 'T. Vlierbes', 'OH WB PPP',
    'Huidige afdeling kan het gedrag niet meer begeleiden.', '', [[9, 'Zorggroep Voorbeeld stuurt het gedragsplan op.']]],
  ['Schelpenpad, G.', 'u-rm-aanvraag', 15, 'PG', 'VV 5', 'Thuis', 'RM', 'Wacht op informatie', '', 'M. Lindeboom', 'WB OH',
    'RM is aangevraagd. Meneer wil niet verhuizen.', 'Alleen bellen via de mentor.', [[1, 'Mentor gebeld. Zitting is gepland.']]],
  ['Appelgaard, T.', 'a-voorkeur', 160, 'PG', 'VV 5', 'Thuis', 'Art. 21', 'In behandeling', '', 'T. Vlierbes', 'VL SH',
    'Wil graag in de buurt van de kerk blijven wonen.', '', [[21, 'Dochter gebeld. Thuis gaat het nog, dagbesteding 4 dagen.']]],
  ['Boterbloem, E.', 'a-andere', 140, 'Somatiek', 'VV 6', 'Bij familie', 'Niet van toepassing', 'In behandeling', '', 'S. Hazelaar', 'HR NS HM KKW',
    'Woont tijdelijk bij haar zoon.', '', []],
  ['Zilverschoon, L.', 'a-voorkeur', 95, 'PG', 'VV 5', 'Thuis', 'Art. 21', 'In behandeling', '', 'M. Lindeboom', 'SH',
    'Alleen SH, haar zus woont daar.', 'Zus woont op dezelfde locatie.', [[30, 'Mevrouw is komen kijken met haar nicht.']]],
  ['Molenwiek, B.', 'a-voorkeur', 61, 'Somatiek', 'VV 4', 'Thuis', 'Niet van toepassing', 'Nieuw', '', 'R. Berkenlaan', 'HtS BH',
    'Valgevaar, trap in huis.', '', []],
  ['Rietkraag, F.', 'a-andere', 33, 'PG', 'VV 5', 'Andere instelling', 'Art. 21', 'In behandeling', 'Thuiszorg Testland', 'T. Vlierbes', 'PPP WB VL',
    'Tijdelijk ergens anders geplaatst, wil terug naar de eigen buurt.', '', [[14, 'Dossierhouder gebeld, zij houden de status bij.']]],
  ['Korenschoof, D.', 'i-verhuizing', 18, 'Somatiek', 'VV 8', 'Eigen locatie', 'Niet van toepassing', 'In behandeling', '', '', 'NS HR',
    'Zorgvraag past niet meer op de huidige afdeling.', 'Verhuizen in overleg met de teamleider.', [[7, 'Teamleider akkoord zodra er een kamer vrijkomt.']]],
  ['Lavendel, S.', 'v-partner', 210, 'PG', 'VV 5', 'Thuis', 'Art. 21', 'In behandeling', '', 'M. Lindeboom', 'OH VL',
    'Wil samen met echtgenoot verhuizen.', 'Hoort bij Lavendel, K.', []],
  ['Lavendel, K.', 'v-partner', 210, 'Somatiek', 'VV 4', 'Thuis', 'Niet van toepassing', 'In behandeling', '', 'M. Lindeboom', 'OH VL',
    'Wil samen met echtgenote verhuizen.', 'Hoort bij Lavendel, S.', []],
  ['Sterrenkijker, N.', 'v-woon', 180, 'Somatiek', 'VV 4', 'Thuis', 'Niet van toepassing', 'In behandeling', '', 'S. Hazelaar', 'KKW',
    'Wil een kamer met uitzicht op het water.', '', []],
  ['Haverveld, I.', 'v-geo', 120, 'PG', 'VV 5', 'Thuis', 'Art. 21', 'On hold', '', 'T. Vlierbes', 'HM HtS',
    'Kinderen wonen in de buurt van HM.', 'Pas na de zomer weer bellen.', [[40, 'Dochter vraagt om even te wachten.']]],
  ['Bosanemoon, R.', 'v-vpt', 88, 'Somatiek', 'VV 6', 'Thuis', 'Niet van toepassing', 'Nieuw', '', 'R. Berkenlaan', 'BH HtS',
    'Heeft nu VPT in een aanleunwoning.', '', []],
  ['Eikenlaan, O.', 'v-geen', 45, 'PG', 'VV 5', 'Bij familie', 'Art. 21', 'Nieuw', 'Zorggroep Voorbeeld', '', 'VL WB PPP SH OH',
    'Staat ook bij een andere aanbieder op de lijst.', '', []],
  ['Maanzaad, Y.', 'z-geen', 130, 'Somatiek', 'VV 4', 'Thuis', 'Niet van toepassing', 'In behandeling', '', 'S. Hazelaar', 'HR',
    'Wil nu nog niet verhuizen.', '', [[60, 'Gaat goed thuis. Over een half jaar weer bellen.']]],
  ['Vlinderstruik, U.', 'z-woon', 75, 'PG', 'VV 5', 'Thuis', 'Art. 21', 'In behandeling', '', 'T. Vlierbes', 'SH VL',
    'Staat er uit voorzorg op.', '', []],
];

const VOORBEELD_OPGENOMEN = [
  ['Tulpenveld, V.', 'u-zh', 40, 'Somatiek', 'VV 6', 'Eigen locatie', 'Niet van toepassing', 'Aanbod gedaan', '', 'S. Hazelaar', 'HM', 'Opgenomen vanuit het ziekenhuis.', '', [], 11],
  ['Zonnebloem, Q.', 'a-voorkeur', 170, 'PG', 'VV 5', 'Eigen locatie', 'Art. 21', 'Aanbod gedaan', '', 'M. Lindeboom', 'WB', '', '', [], 25],
  ['Heidebrem, X.', 'u-door-crisis', 52, 'PG', 'VV 7', 'Eigen locatie', 'RM', 'Aanbod gedaan', '', 'T. Vlierbes', 'OH', '', '', [], 33],
];

/* ---- datums (altijd als jjjj-mm-dd, gerekend in UTC zodat zomertijd niets verschuift) ---- */
const isoVan = d => d.toISOString().slice(0, 10);
const utc = iso => { const [j, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(j, m - 1, d)); };
const vandaag = () => { const n = new Date(); return isoVan(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()))); };
const plusDagen = (iso, n) => { const d = utc(iso); d.setUTCDate(d.getUTCDate() + n); return isoVan(d); };
const dagenTot = iso => Math.round((utc(iso) - utc(vandaag())) / 864e5);

function plusNorm(iso, norm) {
  if (!iso || !norm) return '';
  const [n, soort] = norm;
  if (soort === 'd') return plusDagen(iso, n);
  if (soort === 'w') return plusDagen(iso, n * 7);
  const d = utc(iso), dag = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const laatste = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dag, laatste));
  return isoVan(d);
}

function beginstand() {
  const nu = vandaag();
  const maak = (r, i, opgenomen) => {
    const [naam, status, geleden, van, wlz, verblijf, wzd, behandeling, dossierhouder, casemanager, loc, toelichting, opmerking, notities, opname] = r;
    const statusDatum = plusDagen(nu, -geleden);
    const locaties = loc.split(' ');
    return {
      id: 'c' + i, naam, nummer: String(900101 + i * 7), status, statusDatum,
      uiterste: plusNorm(statusDatum, STATUSSEN.find(s => s.id === status).norm),
      behandeling, opname: opname ? plusDagen(nu, -opname) : '', van,
      beheer: dossierhouder ? 'Andere aanbieder' : 'Eigen organisatie',
      verblijf, toelichting, wlz, wzd, casemanager, opmerking, voorkeur: locaties[0], dossierhouder, locaties,
      notities: notities.map(([d, tekst]) => ({ datum: plusDagen(nu, -d), tekst })), opgenomen,
    };
  };
  return {
    volgende: 1,
    clienten: [
      ...VOORBEELD.map((r, i) => maak(r, i, false)),
      ...VOORBEELD_OPGENOMEN.map((r, i) => maak(r, i + VOORBEELD.length, true)),
    ],
    statussen: STATUSSEN.map(s => ({ ...s })),
    keuzes: JSON.parse(JSON.stringify(KEUZES)),
  };
}
