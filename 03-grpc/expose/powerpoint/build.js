'use strict';
// ============================================================================
//  Génère ../expose-grpc.pptx : le diaporama PowerPoint de l'exposé gRPC
//  Medoune MASSALY & Alioune DIOUF · Master 1 Web Services · UASZ
//
//  Style : celui de notre client Angular (« plan technique ») : papier quadrillé,
//  encre bleu nuit, sarcelle gRPC, ambre pour le streaming, panneaux sombres
//  pour le code. Polices : Segoe UI et Consolas (les polices de repli du client,
//  présentes sur tout PC Windows : le diaporama s'affiche pareil partout).
//
//  Lancer :  npm install   puis   npm run build
// ============================================================================

const path = require('path');
const pptxgen = require('pptxgenjs');
const JSZip = require('jszip');
const sharp = require('sharp');
const QRCode = require('qrcode');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const lu = require('react-icons/lu');

const SORTIE = path.join(__dirname, '..', 'expose-grpc.pptx');
const FIGURES = path.join(__dirname, '..', 'figures');
const SITE = 'https://massaly2609.github.io/web-services-uasz/';

// Couleurs du client Angular (frontend/src/styles.css)
const K = {
  ink: '0D1B2A', ink2: '3D4F63', muted: '778596',
  bg: 'EDF1F5', surface: 'FFFFFF', surface2: 'F6F8FB', line: 'DBE2EA', line2: 'C3CDD8',
  teal: '0F8A8F', tealStrong: '0B6E72', tealInk: '0A5559', tealSoft: 'E0F2F2', tealGlow: '7FE0D8',
  amber: 'C96D07', amberSoft: 'FDF0DC', amberLight: 'F2B45C',
  red: 'C0392B', redSoft: 'FBE8E6', redGlow: 'FF9D92',
  green: '15804A', greenSoft: 'E2F3E9', greenGlow: '7EE2A8',
  violet: '6D5BD0', violetSoft: 'ECE9FB',
  night: '0B1620', panel: '101F2B', panel2: '13222E', pline: '1D2F3D', ptext: 'D4E6EC', pmuted: '6F8796',
  code: '0E1A24', codeText: 'D7E5EA', codeGreen: '86E5A9', codeType: '9FC3CC',
};
const SANS = 'Segoe UI';
const MONO = 'Consolas';
const W = 13.333;
const MX = 0.6;
const CW = W - 2 * MX; // 12.133

// ---------------------------------------------------------------------------
//  Images générées : fonds quadrillés, icônes, logo, QR code
// ---------------------------------------------------------------------------
const png64 = (buf) => 'image/png;base64,' + buf.toString('base64');

function hexPoints(cx, cy, r) {
  return [-90, -30, 30, 90, 150, 210]
    .map((a) => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(1)},${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`)
    .join(' ');
}

async function fond({ couleur, trait, opacite, hexas = false }) {
  const L = 1920, H = 1080, P = 40;
  let g = '';
  for (let x = 0; x <= L; x += P) g += `<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`;
  for (let y = 0; y <= H; y += P) g += `<line x1="0" y1="${y}" x2="${L}" y2="${y}"/>`;
  const deco = hexas
    ? `<g fill="none" stroke="#${K.teal}">
         <polygon points="${hexPoints(1780, 980, 330)}" stroke-width="3" stroke-opacity="0.22"/>
         <polygon points="${hexPoints(1480, 1060, 190)}" stroke-width="2" stroke-opacity="0.16"/>
         <polygon points="${hexPoints(140, 1040, 120)}" stroke-width="2" stroke-opacity="0.10"/>
       </g>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}">
    <rect width="${L}" height="${H}" fill="#${couleur}"/>
    <g stroke="#${trait}" stroke-opacity="${opacite}" stroke-width="1.5">${g}</g>${deco}</svg>`;
  return png64(await sharp(Buffer.from(svg)).png().toBuffer());
}

async function logoHexa(couleur) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="230"><polygon points="${hexPoints(100, 115, 112)}" fill="#${couleur}"/></svg>`;
  return png64(await sharp(Buffer.from(svg)).png().toBuffer());
}

const cacheIcones = new Map();
async function icone(nom, couleur) {
  const cle = nom + couleur;
  if (!cacheIcones.has(cle)) {
    if (!lu[nom]) throw new Error('Icône inconnue : ' + nom);
    let svg = renderToStaticMarkup(React.createElement(lu[nom], { size: 256 }));
    svg = svg.replace(/currentColor/g, '#' + couleur);
    if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    cacheIcones.set(cle, png64(await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer()));
  }
  return cacheIcones.get(cle);
}

// ---------------------------------------------------------------------------
//  Petits outils de dessin
// ---------------------------------------------------------------------------
let pres;
const ombre = () => ({ type: 'outer', color: K.ink, opacity: 0.12, blur: 14, offset: 4, angle: 90 });
const ombreNuit = () => ({ type: 'outer', color: '000000', opacity: 0.4, blur: 22, offset: 6, angle: 90 });

function txt(s, texte, o) {
  s.addText(texte, Object.assign(
    { fontFace: SANS, fontSize: 15, color: K.ink, margin: 0, valign: 'top', isTextBox: true, lang: 'fr-FR' }, o));
}
const r = (text, options = {}) => ({ text, options });
const m = (text, options = {}) => ({ text, options: Object.assign({ fontFace: MONO }, options) });

function carte(s, x, y, w, h, o = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h,
    fill: { color: o.fill || K.surface },
    line: { color: o.line || K.line, width: o.lw || 1, dashType: o.dash || 'solid' },
    rectRadius: o.r !== undefined ? o.r : 0.12,
    shadow: o.ombre === false ? undefined : (o.nuit ? ombreNuit() : ombre()),
  });
}

function puce(s, texte, x, y, w, h, o = {}) {
  s.addText(texte, {
    shape: pres.shapes.ROUNDED_RECTANGLE, x, y, w, h, rectRadius: h / 2,
    fill: { color: o.fill || K.tealSoft }, line: { color: o.line || o.fill || K.tealSoft, width: 1 },
    fontFace: o.mono ? MONO : SANS, fontSize: o.size || 12, bold: !!o.bold, color: o.color || K.tealInk,
    align: 'center', valign: 'middle', margin: 0, lang: 'fr-FR',
  });
}

// Hexagone « pointe en haut », comme les avatars et le logo du client
function hexa(s, cx, cy, d, o = {}) {
  const hv = d * 1.1547;
  s.addShape(pres.shapes.HEXAGON, {
    x: cx - hv / 2, y: cy - d / 2, w: hv, h: d, rotate: 90,
    fill: { color: o.fill || K.teal }, line: { color: o.line || o.fill || K.teal, width: o.lw || 1 },
  });
  if (o.texte) {
    txt(s, o.texte, {
      x: cx - d / 2, y: cy - hv / 2, w: d, h: hv, align: 'center', valign: 'middle',
      fontFace: o.mono === false ? SANS : MONO, fontSize: o.size || 12, bold: true, color: o.color || 'FFFFFF',
    });
  }
}

function fleche(s, x1, y1, x2, y2, o = {}) {
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
    flipH: x2 < x1, flipV: y2 < y1,
    line: {
      color: o.color || K.ink2, width: o.width || 1.5, dashType: o.dash || 'solid',
      endArrowType: o.tete === false ? undefined : 'triangle',
    },
  });
}

async function pastilleIcone(s, nom, x, y, d, fondC, couleur) {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fondC }, line: { color: fondC, width: 1 } });
  const p = d * 0.56;
  s.addImage({ data: await icone(nom, couleur), x: x + (d - p) / 2, y: y + (d - p) / 2, w: p, h: p });
}

// Panneau de code sombre : lignes = tableaux de morceaux { text, color, bold, italic }
function panneauCode(s, lignes, x, y, w, h, o = {}) {
  carte(s, x, y, w, h, { fill: K.code, line: K.pline, r: 0.12, ombre: o.ombre });
  const runs = [];
  lignes.forEach((ligne, i) => {
    const fin = i < lignes.length - 1;
    if (ligne.length === 0) { runs.push(r(' ', { breakLine: fin })); return; }
    ligne.forEach((p, j) => runs.push(r(p.text, {
      color: p.color || K.codeText, bold: !!p.bold, italic: !!p.italic, breakLine: fin && j === ligne.length - 1,
    })));
  });
  txt(s, runs, {
    x: x + (o.padX || 0.3), y: y + (o.padY || 0.22), w: w - 2 * (o.padX || 0.3), h: h - 2 * (o.padY || 0.22),
    fontFace: MONO, fontSize: o.size || 13, color: K.codeText, lineSpacingMultiple: o.interligne || 1.0,
    valign: o.valign || 'top',
  });
}

// Coloration du fichier .proto
function colorerProto(ligne) {
  const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|\b(syntax|package|service|rpc|returns|message)\b|\b(stream)\b|\b(int64|int32|string|bool|double|bytes)\b|\b(\d+)\b|([^\s"/]+?(?=[\s;(){}=,"]|$)|[;(){}=,])|(\s+)/g;
  const out = [];
  let mm;
  const pousser = (text, style) => {
    const der = out[out.length - 1];
    if (der && der.color === style.color && !!der.bold === !!style.bold && !!der.italic === !!style.italic) der.text += text;
    else out.push(Object.assign({ text }, style));
  };
  while ((mm = re.exec(ligne)) !== null) {
    if (mm[0] === '') { re.lastIndex++; continue; }
    if (mm[1]) pousser(mm[1], { color: K.pmuted, italic: true });
    else if (mm[2]) pousser(mm[2], { color: K.codeGreen });
    else if (mm[3]) pousser(mm[3], { color: K.tealGlow });
    else if (mm[4]) pousser(mm[4], { color: K.amberLight, bold: true });
    else if (mm[5]) pousser(mm[5], { color: K.codeType });
    else if (mm[6]) pousser(mm[6], { color: K.amberLight });
    else pousser(mm[0], { color: K.codeText });
  }
  return out;
}

function entete(s, kicker, titre, sous) {
  txt(s, kicker, { x: MX, y: 0.42, w: 10, h: 0.3, fontFace: MONO, fontSize: 13, color: K.teal });
  s.addText(titre, { placeholder: 'title' });
  if (sous) txt(s, sous, { x: MX, y: 1.4, w: CW, h: 0.42, fontSize: 16, color: K.ink2 });
}

// ---------------------------------------------------------------------------
//  Le diaporama
// ---------------------------------------------------------------------------
async function construire() {
  pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13,333 × 7,5 pouces (16:9)
  pres.author = 'Medoune MASSALY et Alioune DIOUF';
  pres.company = 'Université Assane Seck de Ziguinchor';
  pres.title = 'gRPC : des appels de procédure à distance modernes';
  pres.subject = 'Exposé Web Services · Master 1 · UASZ';
  pres.theme = { headFontFace: SANS, bodyFontFace: SANS };

  const fondClair = await fond({ couleur: K.bg, trait: K.ink, opacite: 0.055 });
  const fondNuit = await fond({ couleur: K.night, trait: 'FFFFFF', opacite: 0.035, hexas: true });
  const logo = await logoHexa(K.teal);

  pres.defineSlideMaster({
    title: 'NUIT_TITRE',
    background: { data: fondNuit },
    objects: [{ placeholder: { options: {
      name: 'title', type: 'title', x: 0.8, y: 1.38, w: 6.6, h: 1.45,
      fontFace: SANS, fontSize: 96, bold: true, color: 'FFFFFF', margin: 0, valign: 'top', align: 'left',
    }, text: '' } }],
  });
  pres.defineSlideMaster({
    title: 'NUIT_FIN',
    background: { data: fondNuit },
    objects: [{ placeholder: { options: {
      name: 'title', type: 'title', x: 2.45, y: 0.95, w: 8, h: 1.05,
      fontFace: SANS, fontSize: 60, bold: true, color: 'FFFFFF', margin: 0, valign: 'top', align: 'left',
    }, text: '' } }],
  });
  pres.defineSlideMaster({
    title: 'CONTENU',
    background: { data: fondClair },
    objects: [
      { placeholder: { options: {
        name: 'title', type: 'title', x: MX, y: 0.68, w: CW, h: 0.72,
        fontFace: SANS, fontSize: 34, bold: true, color: K.ink, margin: 0, valign: 'top', align: 'left',
      }, text: '' } },
      { image: { x: MX, y: 7.03, w: 0.19, h: 0.22, data: logo } },
      { text: { text: 'gRPC · Master 1 Web Services · UASZ', options: {
        x: MX + 0.3, y: 7.0, w: 6, h: 0.28, fontFace: SANS, fontSize: 11, color: K.muted, margin: 0, valign: 'middle',
      } } },
    ],
    slideNumber: { x: W - MX - 0.8, y: 7.0, w: 0.8, h: 0.28, fontFace: MONO, fontSize: 11, color: K.muted, align: 'right', margin: 0 },
  });

  // =========================================================================
  //  1 · Titre
  // =========================================================================
  pres.addSection({ title: 'Ouverture' });
  {
    const s = pres.addSlide({ masterName: 'NUIT_TITRE', sectionTitle: 'Ouverture' });
    hexa(s, 0.98, 1.06, 0.36, { fill: K.teal, texte: 'g', size: 13 });
    txt(s, 'EXPOSÉ · WEB SERVICES · MASTER 1 · UASZ', { x: 1.32, y: 0.92, w: 6, h: 0.3, fontFace: MONO, fontSize: 13, color: K.tealGlow, charSpacing: 1.5 });
    s.addText('gRPC', { placeholder: 'title' });
    txt(s, 'Des appels de procédure à distance modernes', { x: 0.82, y: 3.12, w: 7.0, h: 0.5, fontSize: 24, color: 'FFFFFF' });
    txt(s, [
      m('HTTP/2', { color: K.tealGlow }), m('  ·  ', { color: K.pmuted }),
      m('Protocol Buffers', { color: K.tealGlow }), m('  ·  ', { color: K.pmuted }),
      m('streaming', { color: K.amberLight }),
    ], { x: 0.82, y: 3.75, w: 6.7, h: 0.4, fontSize: 17 });
    puce(s, 'Exposé + TP guidé', 0.82, 4.5, 2.25, 0.46, { fill: K.amberLight, color: K.ink, bold: true, size: 14 });
    puce(s, 'Spring Boot · Armeria · Angular', 3.27, 4.5, 3.35, 0.46, { fill: K.panel, line: K.pline, color: K.ptext, size: 14 });
    txt(s, [r('Présenté par : ', { bold: true }), r('Medoune MASSALY · Alioune DIOUF')], { x: 0.82, y: 5.55, w: 6.7, h: 0.35, fontSize: 17, color: 'FFFFFF' });
    txt(s, 'Université Assane Seck de Ziguinchor · 9 décembre 2026', { x: 0.82, y: 5.95, w: 6.7, h: 0.3, fontSize: 14, color: K.pmuted });

    // Carte « le résultat », dans le style du panneau de flux du client
    const cx = 7.95, cy = 0.95, cw = 4.78, ch = 5.55;
    carte(s, cx, cy, cw, ch, { fill: K.panel, line: K.pline, r: 0.16, nuit: true });
    txt(s, 'LE RÉSULTAT DU TP', { x: cx + 0.35, y: cy + 0.32, w: 3.5, h: 0.28, fontFace: MONO, fontSize: 12, color: K.amberLight, charSpacing: 1.5 });
    txt(s, 'service PersonneService', { x: cx + 0.35, y: cy + 0.66, w: 4.2, h: 0.42, fontFace: MONO, fontSize: 20, bold: true, color: 'FFFFFF' });
    txt(s, 'Un annuaire de personnes, 8 méthodes :', { x: cx + 0.35, y: cy + 1.16, w: 4.2, h: 0.3, fontSize: 14, color: K.ptext });
    const lignes = [
      ['unaire', K.tealGlow, K.teal, [r('Ajouter · Lister · Rechercher', { bold: true, breakLine: true }), r('Modifier · Supprimer', { bold: true })], 0.56],
      ['flux serveur', K.amberLight, K.amber, [r('Suivre', { bold: true }), r(' : tout, en direct')], 0.32],
      ['flux client', K.amberLight, K.amber, [r('Importer', { bold: true }), r(' : un envoi en lot')], 0.32],
      ['bidirectionnel', K.amberLight, K.amber, [r('RechercherEnFlux', { bold: true })], 0.32],
    ];
    let y = cy + 1.75;
    for (const [etiq, coul, bord, texte, hh] of lignes) {
      puce(s, etiq, cx + 0.35, y, 1.5, 0.32, { fill: K.panel2, line: bord, color: coul, mono: true, size: 11.5 });
      txt(s, texte, { x: cx + 2.02, y: y + 0.01, w: cw - 2.25, h: hh, fontSize: 14, color: K.ptext, valign: 'top', lineSpacingMultiple: 1.0 });
      y += hh + 0.4;
    }
    txt(s, 'Serveur Java sur :9090 · client Angular · tests Postman', { x: cx + 0.35, y: cy + ch - 0.62, w: cw - 0.7, h: 0.3, fontSize: 12, color: K.pmuted });
    s.addNotes(
      "Bonjour à tous. Nous allons vous présenter gRPC, le framework d'appels de procédure à distance créé par Google. " +
      "D'abord un exposé court sur les six points demandés, puis l'essentiel du temps sur le TP : à la fin, chacun aura " +
      "testé notre service PersonneService dans Postman et commencé son propre client.");
  }

  // =========================================================================
  //  2 · Plan de la séance
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Ouverture' });
    entete(s, 'Organisation', 'Plan de la séance', "Un exposé court pour comprendre, puis le TP pour pratiquer");

    // Partie 1 : l'exposé
    const gx = MX, gy = 2.05, gw = 5.0, gh = 4.65;
    carte(s, gx, gy, gw, gh);
    txt(s, "Partie 1 · L'exposé", { x: gx + 0.35, y: gy + 0.3, w: 3.4, h: 0.4, fontSize: 20, bold: true });
    puce(s, '≈ 20 min', gx + gw - 1.4, gy + 0.3, 1.05, 0.38, { fill: K.surface2, line: K.line2, color: K.ink2, bold: true, size: 13 });
    const points = ['Introduction', 'Fonctionnement', 'Langage de définition (IDL)', 'Avantages et inconvénients', 'Sécurité', 'Tableau comparatif'];
    points.forEach((p, i) => {
      const yy = gy + 1.05 + i * 0.58;
      hexa(s, gx + 0.58, yy + 0.2, 0.4, { fill: K.tealSoft, line: K.teal, texte: '0' + (i + 1), color: K.tealInk, size: 11 });
      txt(s, p, { x: gx + 1.05, y: yy + 0.03, w: 3.7, h: 0.35, fontSize: 16, valign: 'middle' });
    });

    // Partie 2 : le TP (mise en avant)
    const dx = 5.9, dw = W - MX - dx;
    carte(s, dx, gy, dw, gh, { line: K.teal, lw: 2 });
    txt(s, 'Partie 2 · Le TP guidé', { x: dx + 0.35, y: gy + 0.3, w: 4.5, h: 0.4, fontSize: 20, bold: true });
    puce(s, '≈ 1 h', dx + dw - 1.25, gy + 0.3, 0.9, 0.38, { fill: K.amberSoft, line: K.amber, color: K.amber, bold: true, size: 13 });
    txt(s, 'Chacun refait le service sur son poste, puis écrit son propre client.', { x: dx + 0.35, y: gy + 0.78, w: dw - 0.7, h: 0.3, fontSize: 13.5, color: K.ink2 });
    const etapes = [
      ['Lancer le serveur gRPC', '10 min'],
      ['Tester les 5 méthodes dans Postman', '20 min'],
      ['Voir le flux Suivre() en direct', '10 min'],
      ['Écrire son propre client', '20 min'],
    ];
    etapes.forEach(([t, d], i) => {
      const yy = gy + 1.25 + i * 0.64;
      puce(s, 'Étape ' + (i + 1), dx + 0.35, yy, 1.15, 0.4, { fill: K.tealSoft, line: K.teal, color: K.tealInk, mono: true, size: 12 });
      txt(s, t, { x: dx + 1.7, y: yy, w: dw - 3.0, h: 0.4, fontSize: 16, valign: 'middle' });
      txt(s, d, { x: dx + dw - 1.25, y: yy, w: 0.9, h: 0.4, fontSize: 13.5, color: K.muted, align: 'right', valign: 'middle' });
    });
    txt(s, [r('Tout est sur le site guide, étapes 18 à 22 :', { breakLine: true }), m('massaly2609.github.io/web-services-uasz', { color: K.tealInk })],
      { x: dx + 0.35, y: gy + gh - 0.78, w: dw - 0.7, h: 0.55, fontSize: 13, color: K.ink2 });
    s.addNotes(
      "La séance a deux temps. D'abord l'exposé, environ vingt minutes, sur les six points demandés pour chaque web service. " +
      "Ensuite le TP, qui prend la plus grande partie du temps : lancer le serveur, le tester dans Postman, voir le streaming, " +
      "puis écrire son propre client. Tout est détaillé sur le site guide, étapes 18 à 22.");
  }

  // =========================================================================
  //  3 · Introduction
  // =========================================================================
  pres.addSection({ title: "L'exposé" });
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '01 · Introduction', 'gRPC en une phrase',
      "RPC : appeler une fonction qui s'exécute sur une autre machine, comme si elle était locale");

    carte(s, MX, 2.02, CW, 1.0, { fill: K.night, line: K.night, r: 0.14 });
    txt(s, [
      r('gRPC est un framework RPC '), r('open source', { bold: true }), r(' et '), r('haute performance', { bold: true }),
      r(". Le client appelle les méthodes d'un "), r('contrat', { bold: true }), r(' ; les messages sont en '),
      r('Protocol Buffers', { color: K.tealGlow, bold: true }), r(' et voyagent sur '), r('HTTP/2', { color: K.tealGlow, bold: true }), r('.'),
    ], { x: MX + 0.35, y: 2.02, w: CW - 0.7, h: 1.0, fontSize: 18, color: 'FFFFFF', valign: 'middle', lineSpacingMultiple: 1.1 });

    // Schéma : application → stub → HTTP/2 → serveur → votre code
    const by = 3.62, bh = 0.92;
    txt(s, [r('Machine cliente', { bold: true })], { x: MX, y: 3.27, w: 3, h: 0.28, fontSize: 12.5, color: K.muted });
    txt(s, [r('Machine serveur', { bold: true })], { x: 7.75, y: 3.27, w: 3, h: 0.28, fontSize: 12.5, color: K.muted });
    const boite = (x, w, titre, sous, st) => {
      carte(s, x, by, w, bh, { fill: st.fill, line: st.line, lw: 1.25 });
      txt(s, [r(titre, { bold: true, breakLine: true }), m(sous, { fontSize: 12, color: st.sous || K.ink2 })],
        { x: x + 0.1, y: by, w: w - 0.2, h: bh, fontSize: 15, color: st.color || K.ink, align: 'center', valign: 'middle', lineSpacingMultiple: 1.1 });
    };
    boite(MX, 2.5, 'Application', 'rechercher({ id: 1 })', { fill: K.surface, line: K.line2 });
    boite(3.4, 2.1, 'Stub généré', 'sérialise', { fill: K.tealSoft, line: K.teal, sous: K.tealInk });
    boite(7.75, 2.1, 'Serveur gRPC', 'Armeria :9090', { fill: K.night, line: K.night, color: 'FFFFFF', sous: K.tealGlow });
    boite(10.15, W - MX - 10.15, 'Votre code', 'PersonneGrpcService', { fill: K.amberSoft, line: K.amber });
    fleche(s, MX + 2.5, by + bh / 2, 3.4, by + bh / 2, { color: K.ink2 });
    fleche(s, 9.85, by + bh / 2, 10.15, by + bh / 2, { color: K.ink2 });
    fleche(s, 5.5, by + 0.3, 7.75, by + 0.3, { color: K.teal, width: 2.25 });
    fleche(s, 7.75, by + 0.66, 5.5, by + 0.66, { color: K.amber, width: 2.25 });
    txt(s, 'requête', { x: 5.5, y: by + 0.02, w: 2.25, h: 0.25, fontSize: 11.5, color: K.tealInk, align: 'center', bold: true });
    txt(s, 'HTTP/2', { x: 5.5, y: by + 0.33, w: 2.25, h: 0.3, fontFace: MONO, fontSize: 13, bold: true, color: K.ink, align: 'center' });
    txt(s, 'réponse', { x: 5.5, y: by + 0.7, w: 2.25, h: 0.25, fontSize: 11.5, color: K.amber, align: 'center', bold: true });
    txt(s, "Le stub et la base du serveur sont générés depuis le contrat : on n'écrit ni le code réseau ni la sérialisation.",
      { x: MX, y: 4.66, w: CW, h: 0.3, fontSize: 14, color: K.ink2, italic: true });

    // Quatre repères
    const faits = [
      ['LuBuilding2', 'Origine', 'Créé par Google en 2015, successeur de Stubby'],
      ['LuGitBranch', 'Open source', 'Projet de la CNCF depuis 2017, comme Kubernetes'],
      ['LuZap', 'Performance', 'Messages binaires sur une seule connexion HTTP/2'],
      ['LuLanguages', 'Polyglotte', 'Java, Go, Python, C#, Node.js, Dart…'],
    ];
    const fw = (CW - 3 * 0.3) / 4;
    for (let i = 0; i < 4; i++) {
      const [ic, t, d] = faits[i];
      const fx = MX + i * (fw + 0.3), fy = 5.2;
      carte(s, fx, fy, fw, 1.5);
      await pastilleIcone(s, ic, fx + 0.25, fy + 0.22, 0.5, K.tealSoft, K.teal);
      txt(s, t, { x: fx + 0.88, y: fy + 0.22, w: fw - 1.05, h: 0.5, fontSize: 16, bold: true, valign: 'middle' });
      txt(s, d, { x: fx + 0.25, y: fy + 0.84, w: fw - 0.45, h: 0.55, fontSize: 13, color: K.ink2 });
    }
    s.addNotes(
      "RPC veut dire Remote Procedure Call : on appelle une fonction comme si elle était locale, mais elle s'exécute sur un autre serveur. " +
      "XML-RPC et JSON-RPC, vus en cours, appliquent déjà cette idée ; gRPC en est la version moderne. Le client appelle une méthode " +
      "du stub généré, le message part en binaire sur HTTP/2, le serveur exécute notre code et renvoie la réponse. " +
      "gRPC a été publié par Google en 2015 et appartient à la CNCF depuis 2017.");
  }

  // =========================================================================
  //  4 · Une requête, une réponse
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '02 · Fonctionnement', 'Une requête, une réponse', '');
    txt(s, [r('Exemple réel du TP : '), m('Rechercher({ id: 1 })', { color: K.tealInk, bold: true }),
      r(' : ce que montre Postman, et ce qui passe vraiment sur le réseau')], { x: MX, y: 1.4, w: CW, h: 0.42, fontSize: 16, color: K.ink2 });

    const cy = 2.02, ch = 3.88, cw = (CW - 0.3) / 2;
    // Requête
    const lx = MX;
    carte(s, lx, cy, cw, ch);
    await pastilleIcone(s, 'LuArrowRight', lx + 0.3, cy + 0.25, 0.46, K.tealSoft, K.teal);
    txt(s, 'Requête', { x: lx + 0.9, y: cy + 0.25, w: 2.5, h: 0.46, fontSize: 20, bold: true, valign: 'middle' });
    txt(s, 'rpc Rechercher(RechercherRequest)', { x: lx + 2.55, y: cy + 0.25, w: cw - 2.85, h: 0.46, fontFace: MONO, fontSize: 12, color: K.teal, align: 'right', valign: 'middle' });
    txt(s, 'Le message, dans Postman', { x: lx + 0.3, y: cy + 0.95, w: 4, h: 0.25, fontSize: 12, color: K.muted, bold: true });
    carte(s, lx + 0.3, cy + 1.22, cw - 0.6, 0.52, { fill: K.surface2, line: K.line, ombre: false, r: 0.08 });
    txt(s, '{ "id": 1 }', { x: lx + 0.5, y: cy + 1.22, w: cw - 1, h: 0.52, fontFace: MONO, fontSize: 15, valign: 'middle' });
    txt(s, 'Sur le réseau : HTTP/2', { x: lx + 0.3, y: cy + 1.95, w: 4, h: 0.25, fontSize: 12, color: K.muted, bold: true });
    panneauCode(s, [
      [{ text: 'POST ', color: K.tealGlow, bold: true }, { text: '/uasz.personne.v1.PersonneService/Rechercher' }],
      [{ text: 'content-type: ', color: K.pmuted }, { text: 'application/grpc' }],
      [{ text: 'DATA  ', color: K.pmuted }, { text: '00 00 00 00 02  ' }, { text: '08 01', color: K.amberLight, bold: true }],
    ], lx + 0.3, cy + 2.22, cw - 0.6, 0.9, { size: 11.5, padX: 0.2, padY: 0.14, ombre: false, interligne: 1.05 });
    txt(s, [r('Toujours un '), r('POST', { bold: true }), r(' ; la méthode est dans le chemin.', { breakLine: true }),
      r('Le message lui-même tient en '), r('2 octets', { bold: true }), r(' : '), m('08 01', { color: K.amber, bold: true })],
      { x: lx + 0.3, y: cy + 3.2, w: cw - 0.6, h: 0.55, fontSize: 13, color: K.ink2 });

    // Réponse
    const rx = MX + cw + 0.3;
    carte(s, rx, cy, cw, ch);
    await pastilleIcone(s, 'LuArrowLeft', rx + 0.3, cy + 0.25, 0.46, K.amberSoft, K.amber);
    txt(s, 'Réponse', { x: rx + 0.9, y: cy + 0.25, w: 2, h: 0.46, fontSize: 20, bold: true, valign: 'middle' });
    puce(s, 'OK (0)', rx + 2.25, cy + 0.32, 0.95, 0.32, { fill: K.greenSoft, line: K.green, color: K.green, mono: true, bold: true, size: 12 });
    txt(s, 'returns (Personne)', { x: rx + 3.3, y: cy + 0.25, w: cw - 3.6, h: 0.46, fontFace: MONO, fontSize: 12, color: K.teal, align: 'right', valign: 'middle' });
    txt(s, 'La Personne trouvée, dans Postman', { x: rx + 0.3, y: cy + 0.95, w: 4, h: 0.25, fontSize: 12, color: K.muted, bold: true });
    carte(s, rx + 0.3, cy + 1.22, cw - 0.6, 1.12, { fill: K.surface2, line: K.line, ombre: false, r: 0.08 });
    txt(s, [
      m('{ "id": "1", "nom": "DIOP", "prenom": "Amadou",', { breakLine: true }),
      m('  "date_naissance": "2000-05-15",', { breakLine: true }),
      m('  "adresse": "Ziguinchor", "telephone": "771234567" }'),
    ], { x: rx + 0.45, y: cy + 1.22, w: cw - 0.9, h: 1.12, fontSize: 12, valign: 'middle', lineSpacingMultiple: 1.1 });
    txt(s, 'Sur le réseau', { x: rx + 0.3, y: cy + 2.5, w: 4, h: 0.25, fontSize: 12, color: K.muted, bold: true });
    panneauCode(s, [
      [{ text: 'DATA      ', color: K.pmuted }, { text: '51 octets', color: K.amberLight, bold: true }, { text: '  (la Personne)' }],
      [{ text: 'trailers  ', color: K.pmuted }, { text: 'grpc-status: ' }, { text: '0', color: K.greenGlow, bold: true }],
    ], rx + 0.3, cy + 2.77, cw - 0.6, 0.78, { size: 11.5, padX: 0.2, padY: 0.14, ombre: false, interligne: 1.05 });

    // Le cas d'erreur
    carte(s, MX, 6.08, CW, 0.68, { fill: K.redSoft, line: K.red, ombre: false });
    await pastilleIcone(s, 'LuCircleX', MX + 0.2, 6.15, 0.54, K.redSoft, K.red);
    txt(s, [
      r('Et une erreur ? ', { bold: true }), m('Rechercher({ id: 9999 })'), r(' → HTTP 200, mais les trailers portent '),
      m('grpc-status: 5 NOT_FOUND', { bold: true, color: K.red, breakLine: true }),
      r('Le statut gRPC ne passe pas par le code HTTP : il arrive à la fin, après les données.'),
    ], { x: MX + 0.85, y: 6.08, w: CW - 1.05, h: 0.68, fontSize: 14, color: K.ink, valign: 'middle' });
    s.addNotes(
      "Voici un appel réel du TP : Rechercher avec l'id 1. Dans Postman on écrit du JSON, mais sur le réseau le message ne fait que deux octets, " +
      "08 01. C'est toujours un POST HTTP/2, et le nom de la méthode est dans le chemin. La réponse contient la personne, 51 octets, " +
      "puis des trailers avec le statut : 0 veut dire OK. En cas d'erreur, HTTP reste à 200, mais grpc-status vaut 5, NOT_FOUND.");
  }

  // =========================================================================
  //  5 · Protocol Buffers
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '02 · Fonctionnement', 'Protocol Buffers : des octets, pas du texte', '');
    txt(s, [r('La même recherche '), m('rechercher(1)', { color: K.tealInk, bold: true }), r(' sur nos trois serveurs du cours : taille réelle du corps HTTP, en octets')],
      { x: MX, y: 1.4, w: CW, h: 0.42, fontSize: 16, color: K.ink2 });

    const gx = MX, gy = 2.02, gw = 7.75, gh = 4.73;
    carte(s, gx, gy, gw, gh);
    txt(s, 'Octets échangés pour une recherche', { x: gx + 0.35, y: gy + 0.25, w: 5, h: 0.35, fontSize: 16, bold: true });
    s.addChart(pres.charts.BAR, [
      { name: 'Requête', labels: ['gRPC', 'JSON-RPC', 'XML-RPC'], values: [7, 73, 149] },
      { name: 'Réponse', labels: ['gRPC', 'JSON-RPC', 'XML-RPC'], values: [56, 149, 561] },
    ], {
      x: gx + 0.2, y: gy + 0.7, w: gw - 0.4, h: gh - 0.85,
      barDir: 'bar', barGrouping: 'clustered', barGapWidthPct: 55,
      chartColors: [K.teal, K.amberLight],
      showValue: true, dataLabelPosition: 'outEnd', dataLabelFontFace: '+mn-lt', dataLabelFontSize: 13, dataLabelColor: K.ink, dataLabelFontBold: true,
      catAxisLabelFontFace: '+mn-lt', catAxisLabelFontSize: 15, catAxisLabelColor: K.ink, catAxisLabelFontBold: true,
      catAxisLineShow: false,
      valAxisHidden: true, valAxisMaxVal: 650, valAxisMinVal: 0,
      valGridLine: { color: K.line, size: 1 }, catGridLine: { style: 'none' },
      showLegend: true, legendPos: 't', legendFontFace: '+mn-lt', legendFontSize: 13, legendColor: K.ink2,
    });

    // Chiffres clés
    const sx = gx + gw + 0.3, sw = W - MX - sx;
    const stat = (y, chiffre, l1, l2) => {
      carte(s, sx, y, sw, 1.22);
      txt(s, chiffre, { x: sx + 0.28, y, w: 1.6, h: 1.22, fontSize: 42, bold: true, color: K.teal, valign: 'middle' });
      txt(s, [r('réponse plus petite', { bold: true, breakLine: true }), r(l1, { bold: true, breakLine: true }), r(l2, { color: K.ink2, fontSize: 13 })],
        { x: sx + 1.9, y, w: sw - 2.05, h: 1.22, fontSize: 14, valign: 'middle' });
    };
    stat(gy, '10×', "qu'en XML-RPC", '56 octets contre 561');
    stat(gy + 1.42, '2,7×', "qu'en JSON-RPC", '56 octets contre 149');

    // Lire 08 01
    const py = gy + 2.84, ph = gh - 2.84;
    carte(s, sx, py, sw, ph, { fill: K.night, line: K.night });
    txt(s, [r('Comment lire '), m('08 01', { color: K.amberLight }), r(' ?')], { x: sx + 0.3, y: py + 0.17, w: sw - 0.6, h: 0.32, fontSize: 15, bold: true, color: 'FFFFFF' });
    puce(s, '08', sx + 0.3, py + 0.6, 0.55, 0.32, { fill: K.amberLight, color: K.ink, mono: true, bold: true, size: 13 });
    txt(s, 'champ n° 1, un entier', { x: sx + 1.0, y: py + 0.6, w: sw - 1.2, h: 0.32, fontSize: 13.5, color: K.ptext, valign: 'middle' });
    puce(s, '01', sx + 0.3, py + 1.0, 0.55, 0.32, { fill: K.amberLight, color: K.ink, mono: true, bold: true, size: 13 });
    txt(s, 'sa valeur : 1', { x: sx + 1.0, y: py + 1.0, w: sw - 1.2, h: 0.32, fontSize: 13.5, color: K.ptext, valign: 'middle' });
    txt(s, 'Le nom « id » ne voyage pas.', { x: sx + 0.3, y: py + 1.42, w: sw - 0.5, h: 0.3, fontSize: 12.5, color: K.pmuted });
    s.addNotes(
      "Nous avons mesuré la même recherche sur nos trois serveurs du cours. En XML-RPC, la réponse fait 561 octets ; en JSON-RPC 149 ; " +
      "en gRPC 56 : dix fois moins que XML-RPC. La raison : Protobuf n'envoie pas les noms des champs, seulement leur numéro et leur valeur. " +
      "08 veut dire champ numéro 1, de type entier, et 01 est la valeur. Le prix à payer : sans le fichier .proto, ces octets sont illisibles.");
  }

  // =========================================================================
  //  6 · Les quatre types d'appels
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '02 · Fonctionnement', "Quatre types d'appels", '');
    txt(s, [r('Le mot-clé '), m('stream', { color: K.amber, bold: true }), r(' du contrat choisit le type. Les quatre sont dans notre TP et se testent dans Postman.')],
      { x: MX, y: 1.4, w: CW, h: 0.42, fontSize: 16, color: K.ink2 });

    const types = [
      ['Unaire', 'Rechercher', true, [['→', '{ id: 1 }'], ['←', 'Personne']]],
      ['Flux serveur', 'Suivre', true, [['→', '{ }'], ['←', 'AJOUT'], ['←', 'MODIFICATION'], ['←', '…']]],
      ['Flux client', 'Importer', false, [['→', 'personne 1'], ['→', 'personne 2'], ['→', 'personne 3'], ['←', '3 ajoutées']]],
      ['Bidirectionnel', 'RechercherEnFlux', false, [['→', 'id 1'], ['←', 'trouvée'], ['→', 'id 9999'], ['←', 'introuvable']]],
    ];
    const tw = (CW - 3 * 0.3) / 4, ty = 2.02, th = 3.85;
    for (let i = 0; i < 4; i++) {
      const [titre, methode, navigateur, msgs] = types[i];
      const tx = MX + i * (tw + 0.3);
      carte(s, tx, ty, tw, th, { line: i === 0 ? K.teal : K.amber, lw: 1.25 });
      txt(s, titre, { x: tx + 0.25, y: ty + 0.22, w: tw - 0.5, h: 0.36, fontSize: 18, bold: true });
      txt(s, methode, { x: tx + 0.25, y: ty + 0.6, w: tw - 0.5, h: 0.3, fontFace: MONO, fontSize: 13, color: i === 0 ? K.teal : K.amber });
      const xc = tx + 0.62, xs = tx + tw - 0.62;
      puce(s, 'client', xc - 0.42, ty + 1.05, 0.84, 0.3, { fill: K.surface2, line: K.line2, color: K.ink, size: 11.5, bold: true });
      puce(s, 'serveur', xs - 0.46, ty + 1.05, 0.92, 0.3, { fill: K.night, line: K.night, color: 'FFFFFF', size: 11.5, bold: true });
      s.addShape(pres.shapes.LINE, { x: xc, y: ty + 1.35, w: 0, h: 1.95, line: { color: K.line2, width: 1.5 } });
      s.addShape(pres.shapes.LINE, { x: xs, y: ty + 1.35, w: 0, h: 1.95, line: { color: K.line2, width: 1.5 } });
      msgs.forEach(([sens, etiq], j) => {
        const yy = ty + 1.82 + j * 0.42;
        const versServeur = sens === '→';
        fleche(s, versServeur ? xc : xs, yy, versServeur ? xs : xc, yy, { color: versServeur ? K.teal : K.amber, width: 1.75 });
        txt(s, etiq, { x: xc, y: yy - 0.26, w: xs - xc, h: 0.24, fontFace: MONO, fontSize: 11, color: versServeur ? K.tealInk : K.amber, align: 'center', bold: true });
      });
      const ok = navigateur;
      await pastilleIcone(s, ok ? 'LuCircleCheck' : 'LuCircleX', tx + 0.25, ty + th - 0.55, 0.36, ok ? K.greenSoft : K.redSoft, ok ? K.green : K.red);
      txt(s, ok ? 'navigateur : oui' : 'navigateur : non', { x: tx + 0.7, y: ty + th - 0.55, w: tw - 0.85, h: 0.36, fontSize: 13, bold: true, color: ok ? K.green : K.red, valign: 'middle' });
    }
    panneauCode(s, [[
      { text: 'rpc ', color: K.tealGlow }, { text: 'Suivre(SuivreRequest) ' }, { text: 'returns ', color: K.tealGlow },
      { text: '(' }, { text: 'stream', color: K.amberLight, bold: true }, { text: ' EvenementPersonne);' },
      { text: '   // un message à chaque changement', color: K.pmuted, italic: true },
    ]], MX, 6.08, CW, 0.66, { size: 14, padX: 0.3, padY: 0.1, valign: 'middle' });
    s.addNotes(
      "gRPC propose quatre types d'appels. Unaire : une requête, une réponse, comme une fonction normale. Flux serveur : le client s'abonne " +
      "une fois et le serveur envoie un message à chaque changement ; c'est notre méthode Suivre, qui met à jour l'annuaire en direct. " +
      "Flux client : le client envoie une série de personnes et reçoit un bilan. Bidirectionnel : les deux parlent en même temps. " +
      "Dans le navigateur, gRPC-Web ne permet que les deux premiers.");
  }

  // =========================================================================
  //  7 · Le contrat .proto (IDL)
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '03 · Langage de définition (IDL)', 'Le contrat : personne.proto',
      "Un seul fichier décrit toute l'API. Il sert au serveur Java, au client Angular et à Postman.");

    const code = [
      'syntax = "proto3";',
      'package uasz.personne.v1;',
      '',
      'service PersonneService {',
      '  rpc Ajouter(AjouterRequest)       returns (Personne);',
      '  rpc Lister(ListerRequest)         returns (ListerResponse);',
      '  rpc Rechercher(RechercherRequest) returns (Personne);',
      '  rpc Suivre(SuivreRequest) returns (stream EvenementPersonne);',
      '  // … Modifier, Supprimer, Importer, RechercherEnFlux',
      '}',
      '',
      'message Personne {',
      '  int64  id             = 1;',
      '  string nom            = 2;',
      '  string prenom         = 3;',
      '  string date_naissance = 4;   // yyyy-MM-dd',
      '  string adresse        = 5;',
      '  string telephone      = 6;',
      '}',
    ];
    panneauCode(s, code.map(colorerProto), MX, 2.02, 7.0, 4.73, { size: 12.5, padX: 0.32, padY: 0.25, interligne: 1.02 });

    const ax = MX + 7.3, aw = W - MX - ax;
    carte(s, ax, 2.02, aw, 2.95);
    txt(s, 'Lire le contrat', { x: ax + 0.3, y: 2.2, w: aw - 0.6, h: 0.35, fontSize: 16, bold: true });
    const mots = [
      ['service', "l'interface : ce que sait faire le serveur", false],
      ['rpc', 'une méthode : entrée → sortie', false],
      ['stream', "un flux de messages au lieu d'un seul", true],
      ['message', 'une structure de données typée', false],
      ['= 1, = 2', 'le numéro qui voyage (pas le nom)', false],
    ];
    mots.forEach(([mot, sens, ambre], i) => {
      const yy = 2.68 + i * 0.44;
      puce(s, mot, ax + 0.3, yy, 1.15, 0.32, ambre
        ? { fill: K.amberSoft, line: K.amber, color: K.amber, mono: true, bold: true, size: 12 }
        : { fill: K.tealSoft, line: K.teal, color: K.tealInk, mono: true, bold: true, size: 12 });
      txt(s, sens, { x: ax + 1.6, y: yy - 0.04, w: aw - 1.8, h: 0.4, fontSize: 13, color: K.ink2, valign: 'middle' });
    });

    // Génération de code
    const gy = 5.2, gh = 1.55;
    carte(s, ax, gy, aw, gh);
    txt(s, 'Écrit une fois, généré partout', { x: ax + 0.3, y: gy + 0.18, w: aw - 0.6, h: 0.32, fontSize: 15, bold: true });
    puce(s, 'personne.proto', ax + 0.3, gy + 0.82, 1.6, 0.36, { fill: K.amberSoft, line: K.amber, color: K.ink, mono: true, bold: true, size: 12 });
    fleche(s, ax + 1.95, gy + 1.0, ax + 2.45, gy + 0.78, { color: K.ink2, width: 1.25 });
    fleche(s, ax + 1.95, gy + 1.0, ax + 2.45, gy + 1.22, { color: K.ink2, width: 1.25 });
    puce(s, 'Java · le serveur', ax + 2.5, gy + 0.6, aw - 2.8, 0.34, { fill: K.tealSoft, line: K.teal, color: K.tealInk, size: 12.5, bold: true });
    puce(s, 'TypeScript · Angular', ax + 2.5, gy + 1.05, aw - 2.8, 0.34, { fill: K.tealSoft, line: K.teal, color: K.tealInk, size: 12.5, bold: true });
    s.addNotes(
      "En gRPC, tout part du contrat, écrit en Protocol Buffers : c'est l'IDL, comme WSDL pour SOAP ou OpenAPI pour REST. " +
      "Le mot service décrit l'interface, rpc une méthode avec son message d'entrée et de sortie, stream un flux. Un message est une structure typée, " +
      "et chaque champ a un numéro : c'est ce numéro qui voyage sur le réseau, pas le nom. À partir de ce seul fichier, Maven génère les classes Java " +
      "du serveur et buf génère le client TypeScript d'Angular.");
  }

  // =========================================================================
  //  8 · Avantages et inconvénients
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '04 · Avantages et inconvénients', 'Forces et limites', 'Ce qui fait choisir gRPC… ou pas');
    const cw = (CW - 0.3) / 2, cy = 2.02, ch = 3.95;
    const colonnes = [
      ['Avantages', K.green, K.greenSoft, 'LuCircleCheck', [
        ['LuZap', 'Performance', 'Binaire + HTTP/2 : des messages bien plus petits'],
        ['LuWaves', 'Streaming natif', 'Flux serveur, flux client et bidirectionnel'],
        ['LuFileCheck', 'Contrat strict', 'Les erreurs de type se voient à la compilation'],
        ['LuWandSparkles', 'Code généré', 'Client et serveur produits pour plus de 10 langages'],
      ]],
      ['Inconvénients', K.red, K.redSoft, 'LuCircleX', [
        ['LuEyeOff', "Illisible à l'œil", 'Des octets : il faut le .proto et des outils'],
        ['LuChrome', 'Navigateur limité', 'Passer par gRPC-Web, sans flux client'],
        ['LuWrench', 'Outillage', "protoc et plugins : plus lourd qu'une API REST"],
        ['LuArchiveX', 'Pas de cache HTTP', 'Tout passe en POST : ni cache ni CDN'],
      ]],
    ];
    for (let c = 0; c < 2; c++) {
      const [titre, coul, doux, ic, items] = colonnes[c];
      const cx = MX + c * (cw + 0.3);
      carte(s, cx, cy, cw, ch);
      await pastilleIcone(s, ic, cx + 0.3, cy + 0.25, 0.5, doux, coul);
      txt(s, titre, { x: cx + 0.95, y: cy + 0.25, w: 3, h: 0.5, fontSize: 20, bold: true, valign: 'middle', color: coul });
      for (let i = 0; i < items.length; i++) {
        const [ici, t, d] = items[i];
        const yy = cy + 1.0 + i * 0.72;
        await pastilleIcone(s, ici, cx + 0.32, yy + 0.04, 0.46, doux, coul);
        txt(s, [r(t, { bold: true, breakLine: true }), r(d, { color: K.ink2, fontSize: 13.5 })],
          { x: cx + 0.95, y: yy - 0.02, w: cw - 1.2, h: 0.66, fontSize: 15 });
      }
    }
    carte(s, MX, 6.17, CW, 0.58, { fill: K.tealSoft, line: K.teal, ombre: false });
    txt(s, [r('En pratique : ', { bold: true }), r("REST ou GraphQL vers l'extérieur, "), r('gRPC entre les services internes', { bold: true, color: K.tealInk }), r('.')],
      { x: MX + 0.3, y: 6.17, w: CW - 0.6, h: 0.58, fontSize: 15.5, valign: 'middle' });
    s.addNotes(
      "Les forces de gRPC : la performance, le streaming intégré, un contrat strict qui fait apparaître les erreurs à la compilation, " +
      "et le code généré. Ses limites : les messages sont illisibles sans outils, le navigateur a besoin de gRPC-Web, l'outillage est plus lourd, " +
      "et tout passe en POST, donc pas de cache HTTP. En pratique, les entreprises gardent REST ou GraphQL pour l'extérieur et utilisent gRPC entre leurs microservices.");
  }

  // =========================================================================
  //  9 · Sécurité
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '05 · Sécurité', 'Un appel passe plusieurs portes', 'Chaque couche répond à une question différente, du réseau jusqu\'au service');
    const ly = 3.22;
    s.addShape(pres.shapes.LINE, { x: MX + 1.0, y: ly, w: CW - 2.0, h: 0, line: { color: K.line2, width: 2.5 } });
    // Client et service
    carte(s, MX, 2.55, 1.15, 1.35, { line: K.line2 });
    s.addImage({ data: await icone('LuLaptop', K.ink), x: MX + 0.35, y: 2.75, w: 0.45, h: 0.45 });
    txt(s, 'Client', { x: MX, y: 3.3, w: 1.15, h: 0.35, fontSize: 14, bold: true, align: 'center' });
    carte(s, W - MX - 1.15, 2.55, 1.15, 1.35, { fill: K.night, line: K.night });
    s.addImage({ data: await icone('LuServer', 'FFFFFF'), x: W - MX - 0.8, y: 2.75, w: 0.45, h: 0.45 });
    txt(s, 'Service', { x: W - MX - 1.15, y: 3.3, w: 1.15, h: 0.35, fontSize: 14, bold: true, align: 'center', color: 'FFFFFF' });

    const portes = [
      ['LuLock', 'TLS', K.teal, K.tealSoft, [r('Chiffre les échanges, comme ')], 'https'],
      ['LuIdCard', 'mTLS', K.teal, K.tealSoft, [r('Le client prouve aussi qui il est, par certificat')]],
      ['LuKeyRound', 'Jeton', K.violet, K.violetSoft, [r('Un JWT dans les métadonnées : '), m('authorization')]],
      ['LuFilter', 'Intercepteur', K.violet, K.violetSoft, [r('Vérifie le jeton avant le service : '), m('UNAUTHENTICATED')]],
      ['LuListChecks', 'Validation', K.amber, K.amberSoft, [r('Refuse les données invalides : '), m('INVALID_ARGUMENT')]],
      ['LuTimer', 'Limites', K.amber, K.amberSoft, [r('Délais (deadlines) et taille maximale des messages')]],
    ];
    const x0 = MX + 1.4, x1 = W - MX - 1.4, pw = 1.42;
    const pas = (x1 - x0 - pw) / 5;
    for (let i = 0; i < portes.length; i++) {
      const [ic, nom, coul, doux, desc, finMono] = portes[i];
      const px = x0 + i * pas;
      carte(s, px, 2.45, pw, 1.55, { line: coul, lw: 1.5 });
      await pastilleIcone(s, ic, px + (pw - 0.56) / 2, 2.62, 0.56, doux, coul);
      txt(s, nom, { x: px, y: 3.3, w: pw, h: 0.4, fontSize: 15, bold: true, align: 'center', color: K.ink });
      const runs = desc.map((d) => ({ text: d.text, options: Object.assign({}, d.options, d.options.fontFace === MONO ? { fontSize: 11.5, color: coul } : {}) }));
      if (finMono) runs.push(m(finMono, { fontSize: 11.5, color: coul }));
      txt(s, runs, { x: px - 0.05, y: 4.15, w: pw + 0.1, h: 1.05, fontSize: 12.5, color: K.ink2, align: 'center' });
    }
    // La porte que notre TP applique
    puce(s, '✓ dans notre TP', x0 + 4 * pas + 0.06, 2.06, pw - 0.12, 0.3, { fill: K.greenSoft, line: K.green, color: K.green, bold: true, size: 11.5 });

    carte(s, MX, 5.45, CW, 1.3, { fill: K.amberSoft, line: K.amber, ombre: false });
    await pastilleIcone(s, 'LuTriangleAlert', MX + 0.3, 5.78, 0.62, 'FFFFFF', K.amber);
    txt(s, [
      r('Dans notre TP, ', { bold: true }),
      r('le serveur écoute en clair (sans TLS) et accepte toutes les origines CORS : chaque groupe peut le tester sans configuration. '),
      r('À ne jamais faire en production.', { bold: true, color: K.amber }),
    ], { x: MX + 1.15, y: 5.45, w: CW - 1.45, h: 1.3, fontSize: 15.5, valign: 'middle' });
    s.addNotes(
      "La sécurité d'un appel gRPC se construit par couches. TLS chiffre le canal, comme https ; mTLS ajoute un certificat côté client, " +
      "très utilisé entre microservices. L'utilisateur s'authentifie avec un jeton placé dans les métadonnées ; un intercepteur le vérifie avant " +
      "d'atteindre le service. Le service valide ensuite les données : c'est ce que fait notre TP, avec INVALID_ARGUMENT. Enfin, des délais et " +
      "des tailles maximales protègent contre les abus. Attention : notre serveur de TP est volontairement ouvert, pour que vous puissiez le tester.");
  }

  // =========================================================================
  //  10 · Tableau comparatif
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: "L'exposé" });
    entete(s, '06 · Tableau comparatif', 'gRPC face aux autres web services', 'Les mêmes critères pour les six technologies du cours');
    const tech = ['XML-RPC', 'JSON-RPC', 'SOAP', 'REST', 'GraphQL', 'gRPC'];
    const lignes = [
      ['Année', ['1998', '2005', '1999', '2000', '2015', '2015']],
      ['Format', ['XML', 'JSON', 'XML', 'JSON (souvent)', 'JSON', 'Protobuf (binaire)']],
      ['Transport', ['HTTP', 'HTTP, autres', 'HTTP, SMTP', 'HTTP', 'HTTP', 'HTTP/2']],
      ['Contrat (IDL)', ['aucun', 'aucun', 'WSDL', 'OpenAPI', 'SDL', '.proto (obligatoire)']],
      ['Streaming', ['non', 'non', 'non', 'non', 'abonnements', '3 types de flux']],
      ['Navigateur', ['oui', 'oui', 'difficile', 'oui', 'oui', 'via gRPC-Web']],
      ['Performance', ['faible', 'moyenne', 'faible', 'moyenne', 'moyenne', 'élevée']],
      ["Lisible à l'œil", ['oui', 'oui', 'oui', 'oui', 'oui', 'non']],
      ['Usage type', ['anciens systèmes', 'API simples', 'entreprise', 'API publiques', 'frontends riches', 'microservices']],
    ];
    const bon = new Set(['oui', 'élevée', '3 types de flux']);
    const faible = new Set(['non', 'faible', 'difficile', 'aucun']);
    const bord = { type: 'solid', pt: 0.75, color: K.line };
    const rows = [];
    rows.push([{ text: '', options: { fill: { color: K.night } } }].concat(tech.map((t, i) => ({
      text: t, options: { fill: { color: i === 5 ? K.teal : K.night }, color: 'FFFFFF', bold: true, align: 'center', fontSize: 14.5 },
    }))));
    lignes.forEach(([crit, vals], li) => {
      const fondL = li % 2 ? K.surface2 : K.surface;
      rows.push([{ text: crit, options: { fill: { color: fondL }, bold: true, color: K.ink } }].concat(vals.map((v, i) => {
        const g = i === 5;
        let couleur = K.ink2;
        if (bon.has(v)) couleur = K.green;
        if (faible.has(v)) couleur = g ? K.red : K.muted;
        if (g && !bon.has(v) && !faible.has(v)) couleur = K.tealInk;
        return { text: v, options: { fill: { color: g ? K.tealSoft : fondL }, color: couleur, bold: g, align: 'center' } };
      })));
    });
    s.addTable(rows, {
      x: MX, y: 1.98, w: CW, colW: [1.85, 1.6, 1.6, 1.6, 1.6, 1.7, 2.18],
      rowH: 0.465, fontFace: SANS, fontSize: 13, color: K.ink, valign: 'middle', border: bord, margin: [0.03, 0.08, 0.03, 0.1],
    });
    s.addNotes(
      "Voici gRPC comparé aux autres web services du cours, sur les mêmes critères. gRPC est le seul à imposer un format binaire et HTTP/2, " +
      "avec un contrat obligatoire comme SOAP, et c'est le seul à proposer trois types de flux. En échange, ses messages ne se lisent pas à l'œil, " +
      "et le navigateur doit passer par gRPC-Web. Son terrain naturel : la communication entre microservices.");
  }

  // =========================================================================
  //  11 · Architecture du TP
  // =========================================================================
  pres.addSection({ title: 'Le TP' });
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Le TP' });
    entete(s, '07 · TP et démonstration', 'Ce qui tourne pendant le TP', 'Un seul serveur, un seul port, trois sortes de clients');

    // Contrat partagé
    puce(s, 'proto/personne.proto', 5.05, 1.98, 2.9, 0.42, { fill: K.amberSoft, line: K.amber, color: K.ink, mono: true, bold: true, size: 13.5 });

    // Zone serveur (son nom est écrit en bas, pour laisser passer les flèches du contrat)
    const zx = MX, zy = 2.72, zw = 7.05, zh = 3.22;
    carte(s, zx, zy, zw, zh, { fill: 'F9FBFD', line: K.line2, dash: 'dash', ombre: false, r: 0.14 });
    s.addImage({ data: await icone('LuServer', K.ink2), x: zx + 0.25, y: zy + zh - 0.48, w: 0.3, h: 0.3 });
    txt(s, 'Serveur · Spring Boot 4 · Java 21', { x: zx + 0.65, y: zy + zh - 0.48, w: 4, h: 0.3, fontSize: 13.5, bold: true, color: K.ink2, valign: 'middle' });

    const bx = (x, y, w, h, l1, l2, st) => {
      carte(s, x, y, w, h, { fill: st.fill, line: st.line, lw: 1.25 });
      txt(s, [r(l1, { bold: true, breakLine: true, fontFace: st.mono ? MONO : SANS }), r(l2, { color: st.sous || K.ink2, fontSize: 12 })],
        { x: x + 0.06, y, w: w - 0.12, h, fontSize: st.size || 13.5, color: st.color || K.ink, align: 'center', valign: 'middle', lineSpacingMultiple: 1.1 });
    };
    // Armeria
    const ax = 5.25, ay = 2.95, aw = 2.1, ah = 2.75;
    carte(s, ax, ay, aw, ah, { fill: K.teal, line: K.tealStrong, lw: 1.25 });
    txt(s, [
      r('Armeria', { bold: true, fontSize: 16, breakLine: true }), m(':9090', { bold: true, fontSize: 24, breakLine: true }),
      r(' ', { fontSize: 6, breakLine: true }),
      r('gRPC', { fontSize: 13.5, breakLine: true }), r('gRPC-Web', { fontSize: 13.5, breakLine: true }), r('réflexion', { fontSize: 13.5 }),
    ], { x: ax, y: ay, w: aw, h: ah, color: 'FFFFFF', align: 'center', valign: 'middle', lineSpacingMultiple: 1.05 });
    bx(2.65, 3.0, 2.3, 0.95, 'PersonneGrpcService', '8 méthodes du contrat', { fill: K.amberSoft, line: K.amber, mono: true, size: 12.5 });
    bx(0.85, 3.0, 1.55, 0.95, 'PersonneService', 'le métier', { fill: K.surface, line: K.line2, mono: true, size: 11.5 });
    bx(0.85, 4.35, 1.55, 0.85, 'H2', 'en mémoire (JPA)', { fill: K.surface, line: K.line2 });
    fleche(s, ax, 3.475, 4.95, 3.475, { color: K.ink2 });
    fleche(s, 2.65, 3.475, 2.4, 3.475, { color: K.ink2 });
    fleche(s, 1.625, 3.95, 1.625, 4.35, { color: K.ink2 });
    txt(s, 'Même couche métier que nos TP XML-RPC et JSON-RPC : seul le protocole change.',
      { x: 2.65, y: 4.2, w: 2.4, h: 1.0, fontSize: 12, color: K.muted, italic: true, valign: 'middle' });

    // Clients
    const kx = 8.95, kw = W - MX - kx;
    const clients = [
      ['LuChrome', 'Client Angular', 'Connect-ES · port 4200', 'gRPC-Web', K.tealSoft, K.teal, 'solid'],
      ['LuSend', 'Postman', 'découvre les méthodes seul', 'gRPC', K.surface, K.line2, 'solid'],
      ['LuCode', 'Votre client', 'React, Vue, Python, Node…', 'au choix', K.surface, K.amber, 'dash'],
    ];
    for (let i = 0; i < clients.length; i++) {
      const [ic, t, d, proto, f, l, dash] = clients[i];
      const ky = 2.9 + i * 1.04;
      carte(s, kx, ky, kw, 0.82, { fill: f, line: l, lw: 1.25, dash });
      s.addImage({ data: await icone(ic, K.ink), x: kx + 0.22, y: ky + 0.22, w: 0.38, h: 0.38 });
      txt(s, [r(t, { bold: true, breakLine: true }), r(d, { fontSize: 12, color: K.ink2 })], { x: kx + 0.75, y: ky, w: kw - 0.9, h: 0.82, fontSize: 15, valign: 'middle' });
      fleche(s, kx, ky + 0.41, ax + aw, ky + 0.41, { color: K.teal, width: 1.75 });
      txt(s, proto, { x: ax + aw + 0.05, y: ky + 0.13, w: kx - ax - aw - 0.1, h: 0.25, fontFace: MONO, fontSize: 11, color: K.tealInk, align: 'center', bold: true });
    }
    // Génération depuis le contrat
    fleche(s, 5.05, 2.19, 3.8, 2.19, { color: K.amber, dash: 'dash', width: 1.25, tete: false });
    fleche(s, 3.8, 2.19, 3.8, 3.0, { color: K.amber, dash: 'dash', width: 1.25 });
    txt(s, 'Maven → Java', { x: 1.6, y: 2.06, w: 2.1, h: 0.26, fontSize: 12, color: K.amber, align: 'right', bold: true });
    fleche(s, 7.95, 2.19, 10.85, 2.19, { color: K.amber, dash: 'dash', width: 1.25, tete: false });
    fleche(s, 10.85, 2.19, 10.85, 2.9, { color: K.amber, dash: 'dash', width: 1.25 });
    txt(s, 'buf → TypeScript', { x: 10.95, y: 2.06, w: 1.78, h: 0.26, fontSize: 12, color: K.amber, bold: true });

    // Repères
    const reperes = [
      ['LuTerminal', [m('mvnw spring-boot:run', { color: K.tealInk }), r('  puis  '), m('npm start', { color: K.tealInk })], 4.6],
      ['LuUsers', [r("3 personnes d'exemple au départ")], 3.6],
      ['LuShieldCheck', [r('Pas de proxy, CORS ouvert')], CW - 4.6 - 3.6 - 0.6],
    ];
    let rxx = MX;
    for (const [ic, contenu, rw] of reperes) {
      carte(s, rxx, 6.12, rw, 0.63);
      s.addImage({ data: await icone(ic, K.teal), x: rxx + 0.2, y: 6.28, w: 0.3, h: 0.3 });
      txt(s, contenu, { x: rxx + 0.62, y: 6.12, w: rw - 0.75, h: 0.63, fontSize: 13, valign: 'middle', color: K.ink });
      rxx += rw + 0.3;
    }
    s.addNotes(
      "Voici ce qui tourne pendant le TP. Un serveur Spring Boot, avec Armeria sur le port 9090 : il parle gRPC pour Postman et gRPC-Web pour " +
      "le navigateur, sans proxy. Derrière, notre service implémente les 8 méthodes du contrat et s'appuie sur la même couche métier que les TP " +
      "XML-RPC et JSON-RPC. Le contrat personne.proto génère le Java côté serveur et le TypeScript côté Angular. Votre client sera la troisième sorte de client.");
  }

  // =========================================================================
  //  12 · Démonstration
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Le TP' });
    entete(s, '07 · TP et démonstration', 'Notre client Angular, en direct', '');
    txt(s, [r('La liste vient de '), m('Lister()', { color: K.tealInk, bold: true }), r(', puis '), m('Suivre()', { color: K.amber, bold: true }),
      r(' la tient à jour sans recharger la page')], { x: MX, y: 1.4, w: CW, h: 0.42, fontSize: 16, color: K.ink2 });
    const capture = await sharp(path.join(FIGURES, 'annuaire.png')).resize({ width: 2000 }).jpeg({ quality: 86 }).toBuffer();
    const ih = 4.7, iw = ih * (2880 / 1720);
    carte(s, MX - 0.04, 2.0, iw + 0.08, ih + 0.08, { r: 0.1 });
    s.addImage({ data: 'image/jpeg;base64,' + capture.toString('base64'), x: MX, y: 2.04, w: iw, h: ih,
      altText: "Capture du client Angular : l'annuaire des personnes et le panneau du flux Suivre()" });

    const dx = MX + iw + 0.4, dw = W - MX - dx;
    txt(s, 'Déroulé de la démo', { x: dx, y: 2.0, w: dw, h: 0.4, fontSize: 18, bold: true });
    const demo = [
      ['Postman appelle Ajouter', 'la carte apparaît dans le navigateur'],
      ['Modifier une personne', 'la carte passe en ambre'],
      ["Rechercher l'id 9999", [m('NOT_FOUND (5)', { color: K.red, bold: true })]],
      ['Ajouter avec la date 15/05/2000', [m('INVALID_ARGUMENT (3)', { color: K.red, bold: true })]],
      ['Le laboratoire', 'Protobuf : 2 octets au lieu de 10'],
    ];
    demo.forEach(([t, d], i) => {
      const yy = 2.6 + i * 0.83;
      hexa(s, dx + 0.24, yy + 0.27, 0.44, { fill: K.teal, texte: String(i + 1), size: 13 });
      txt(s, [r(t, { bold: true, breakLine: true })].concat(typeof d === 'string' ? [r(d, { color: K.ink2, fontSize: 13 })] : d.map((x) => ({ text: x.text, options: Object.assign({ fontSize: 12.5 }, x.options) }))),
        { x: dx + 0.65, y: yy - 0.02, w: dw - 0.65, h: 0.7, fontSize: 14.5 });
    });
    s.addNotes(
      "Place à la démonstration. Nous lançons le serveur et le client Angular. Depuis Postman, nous ajoutons une personne : la carte apparaît " +
      "aussitôt dans le navigateur, sans recharger, grâce au flux Suivre. Une modification la fait passer en ambre. Puis deux erreurs : " +
      "un id qui n'existe pas donne NOT_FOUND, une date au mauvais format donne INVALID_ARGUMENT. Enfin le laboratoire montre les octets réellement envoyés.");
  }

  // =========================================================================
  //  13 · À vous de jouer
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Le TP' });
    entete(s, '07 · TP et démonstration', 'À vous de jouer', 'Le même service sur votre poste, puis votre propre client');
    const etapes = [
      ['Lancer le serveur', [m('cd 03-grpc/backend', { color: K.tealInk }), r('   puis   '), m('mvnw spring-boot:run', { color: K.tealInk }), r('   →   '), m('localhost:9090')], '10 min'],
      ['Tester avec Postman', [r('New → gRPC, '), m('localhost:9090', { color: K.tealInk }), r(', réflexion. Les 5 méthodes, puis 2 erreurs.')], '20 min'],
      ['Voir le flux en direct', [m('Suivre', { color: K.amber }), r(' dans un onglet, '), m('Ajouter', { color: K.tealInk }), r(' dans un autre : le message arrive seul.')], '10 min'],
      ['Écrire votre client', [r('Autre technologie que Java : React ou Vue (gRPC-Web), Python '), m('grpcio', { color: K.tealInk }), r(', Node.js…')], '20 min'],
    ];
    const ew = 8.15;
    etapes.forEach(([t, d, duree], i) => {
      const ey = 2.02 + i * 1.19;
      carte(s, MX, ey, ew, 1.02);
      hexa(s, MX + 0.5, ey + 0.51, 0.56, { fill: K.teal, texte: String(i + 1), size: 16 });
      txt(s, t, { x: MX + 1.05, y: ey + 0.14, w: ew - 2.4, h: 0.36, fontSize: 17, bold: true });
      txt(s, d, { x: MX + 1.05, y: ey + 0.5, w: ew - 1.3, h: 0.42, fontSize: 13.5, color: K.ink2 });
      puce(s, duree, MX + ew - 1.2, ey + 0.16, 0.95, 0.32, { fill: K.surface2, line: K.line2, color: K.ink2, size: 12, bold: true });
    });

    // QR code vers le site guide
    const qx = MX + ew + 0.3, qw = W - MX - qx, qy = 2.02, qh = 4.6;
    carte(s, qx, qy, qw, qh, { line: K.teal, lw: 2 });
    txt(s, 'Le site guide', { x: qx, y: qy + 0.22, w: qw, h: 0.36, fontSize: 17, bold: true, align: 'center' });
    const qr = await QRCode.toBuffer(SITE + '#etape-18', { margin: 1, width: 640, errorCorrectionLevel: 'M', color: { dark: '#0D1B2AFF', light: '#FFFFFFFF' } });
    const qd = 2.35;
    s.addImage({ data: png64(qr), x: qx + (qw - qd) / 2, y: qy + 0.7, w: qd, h: qd, altText: 'QR code du site guide, étape 18' });
    txt(s, [m('massaly2609.github.io', { breakLine: true }), m('/web-services-uasz')], { x: qx + 0.15, y: qy + 3.12, w: qw - 0.3, h: 0.5, fontSize: 12, color: K.tealInk, align: 'center' });
    puce(s, 'Étapes 18 à 22 · gRPC', qx + (qw - 2.3) / 2, qy + 3.72, 2.3, 0.34, { fill: K.tealSoft, line: K.teal, color: K.tealInk, bold: true, size: 12 });
    txt(s, [r('Énoncé : '), m('03-grpc/docs/TP_gRPC.md')], { x: qx + 0.15, y: qy + 4.15, w: qw - 0.3, h: 0.3, fontSize: 11, color: K.muted, align: 'center' });
    s.addNotes(
      "À vous maintenant. Première étape : récupérer le dépôt et lancer le serveur. Deuxième : le tester dans Postman avec les cinq méthodes " +
      "et au moins deux erreurs. Troisième : ouvrir Suivre dans un onglet et Ajouter dans un autre, pour voir le flux. Enfin, écrire votre client " +
      "dans une autre technologie que Java. Scannez le QR code : il ouvre le site guide directement à l'étape 18. Nous passons dans les rangs pour vous aider.");
  }

  // =========================================================================
  //  14 · Références (liens vérifiés le 5 décembre 2026)
  // =========================================================================
  pres.addSection({ title: 'Conclusion' });
  {
    const s = pres.addSlide({ masterName: 'CONTENU', sectionTitle: 'Conclusion' });
    entete(s, '08 · Pour aller plus loin', 'Références', '');
    txt(s, [r('Les liens sont cliquables en mode diaporama · liste complète dans '), m('03-grpc/expose/README.md', { color: K.tealInk })],
      { x: MX, y: 1.4, w: CW, h: 0.42, fontSize: 16, color: K.ink2 });

    // [titre, adresse affichée, adresse réelle, langue, précision (sans lien)]
    const colonnes = [
      { icone: 'LuBookOpen', couleur: K.teal, doux: K.tealSoft, titre: 'Comprendre', sous: 'la documentation officielle', w: 3.62, refs: [
        ['Introduction à gRPC', 'grpc.io/docs/what-is-grpc/introduction', 'https://grpc.io/docs/what-is-grpc/introduction/', 'EN'],
        ["Les 4 types d'appels", 'grpc.io/docs/what-is-grpc/core-concepts', 'https://grpc.io/docs/what-is-grpc/core-concepts/', 'EN'],
        ['Le langage proto3', 'protobuf.dev/programming-guides/proto3', 'https://protobuf.dev/programming-guides/proto3/', 'EN'],
        ["L'encodage binaire", 'protobuf.dev/programming-guides/encoding', 'https://protobuf.dev/programming-guides/encoding/', 'EN'],
        ['La spécification HTTP/2', 'github.com/grpc/grpc/…/PROTOCOL-HTTP2.md', 'https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md', 'EN'],
        ['gRPC comparé à REST', 'learn.microsoft.com/…/grpc/comparison', 'https://learn.microsoft.com/fr-fr/aspnet/core/grpc/comparison', 'FR'],
      ] },
      { icone: 'LuWrench', couleur: K.teal, doux: K.tealSoft, titre: 'Pratiquer', sous: 'les outils de notre TP', w: 3.62, refs: [
        ['Armeria, notre serveur', 'armeria.dev/docs/server-grpc', 'https://armeria.dev/docs/server-grpc', 'EN'],
        ['Connect-ES pour Angular', 'connectrpc.com/docs/web/getting-started', 'https://connectrpc.com/docs/web/getting-started', 'EN'],
        ['gRPC dans Postman', 'learning.postman.com/…/grpc', 'https://learning.postman.com/docs/sending-requests/grpc/grpc-client-overview/', 'EN'],
        ['Codelab gRPC-Java', 'codelabs.developers.google.com/grpc/…', 'https://codelabs.developers.google.com/grpc/getting-started-grpc-java?hl=fr', 'FR'],
        ['Les codes de statut', 'grpc.io/docs/guides/status-codes', 'https://grpc.io/docs/guides/status-codes/', 'EN'],
        ['gRPC: Up and Running', null, null, 'EN', "K. Indrasiri, D. Kuruppu · O'Reilly, 2020"],
      ] },
      { icone: 'LuCirclePlay', couleur: K.amber, doux: K.amberSoft, titre: 'Regarder', sous: 'des vidéos sur YouTube', w: CW - 2 * 3.62 - 2 * 0.3, refs: [
        ['What is RPC? gRPC Introduction.', 'youtu.be/gnchfOojMk4', 'https://youtu.be/gnchfOojMk4', 'EN', 'ByteByteGo · 6 min'],
        ['What is gRPC?', 'youtu.be/hVrwuMnCtok', 'https://youtu.be/hVrwuMnCtok', 'EN', 'IBM Technology · 7 min'],
        ['gRPC Crash Course', 'youtu.be/Yw4rkaTc0f8', 'https://youtu.be/Yw4rkaTc0f8', 'EN', 'Hussein Nasser · 1 h 20'],
        ['The complete gRPC course', 'youtu.be/2Sm_O75I7H0', 'https://www.youtube.com/playlist?list=PLy_6D98if3UJd5hxWNfAqKMr15HZqFnqf', 'EN', 'TECH SCHOOL · série Go et Java'],
        ['Protobuf et gRPC entre langages', 'youtu.be/PQiPmZN_Xfs', 'https://youtu.be/PQiPmZN_Xfs', 'FR', 'Human Talks · 9 min'],
        ['#68 La spécification gRPC', 'youtu.be/HIP7oip8agc', 'https://youtu.be/HIP7oip8agc', 'FR', 'Dev Apps · 1 h 08'],
      ] },
    ];

    const transparent = png64(await sharp({ create: { width: 4, height: 4, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer());
    const y0 = 1.98, ch = 4.82;
    let cx = MX;
    for (const col of colonnes) {
      carte(s, cx, y0, col.w, ch);
      await pastilleIcone(s, col.icone, cx + 0.25, y0 + 0.22, 0.5, col.doux, col.couleur);
      txt(s, col.titre, { x: cx + 0.88, y: y0 + 0.19, w: col.w - 1.1, h: 0.32, fontSize: 17, bold: true });
      txt(s, col.sous, { x: cx + 0.88, y: y0 + 0.49, w: col.w - 1.1, h: 0.26, fontSize: 12, color: K.muted });
      s.addShape(pres.shapes.LINE, { x: cx + 0.25, y: y0 + 0.92, w: col.w - 0.5, h: 0, line: { color: K.line, width: 1 } });

      col.refs.forEach(([titre, affiche, url, langue, detail], i) => {
        const iy = y0 + 1.06 + i * 0.62;
        txt(s, titre, { x: cx + 0.25, y: iy, w: col.w - 0.95, h: 0.27, fontSize: 13, bold: true });
        const fr = langue === 'FR';
        puce(s, langue, cx + col.w - 0.25 - 0.42, iy + 0.03, 0.42, 0.22, {
          mono: true, bold: true, size: 9.5,
          fill: fr ? K.tealSoft : K.surface2, line: fr ? K.teal : K.line2, color: fr ? K.tealInk : K.ink2,
        });
        const ligne = [];
        if (affiche) ligne.push(m(affiche, { color: K.tealInk, fontSize: 9.5 }));
        if (detail) ligne.push(r((affiche ? '  ·  ' : '') + detail, { color: K.muted, fontSize: 10.5 }));
        txt(s, ligne, { x: cx + 0.25, y: iy + 0.28, w: col.w - 0.5, h: 0.22 });
        // Toute la référence est cliquable : une image transparente porte le lien,
        // ce qui évite le soulignement des liens texte (il cache les « _ » des adresses)
        if (url) s.addImage({ data: transparent, x: cx + 0.15, y: iy - 0.04, w: col.w - 0.3, h: 0.58, hyperlink: { url, tooltip: url }, altText: titre + ' : ' + url });
      });
      cx += col.w + 0.3;
    }
    s.addNotes(
      "Pour aller plus loin, trois familles de références. Comprendre : la documentation officielle sur grpc.io et protobuf.dev, " +
      "la spécification du protocole sur HTTP/2, et une comparaison avec REST en français chez Microsoft. Pratiquer : les outils exacts de notre TP, " +
      "Armeria, Connect-ES et Postman, plus un codelab Google en français pour écrire un service gRPC en Java. Regarder : pour démarrer, " +
      "la vidéo ByteByteGo de six minutes ; pour approfondir, le cours de Hussein Nasser ; et deux vidéos en français. Tous les liens sont dans le README.");
  }

  // =========================================================================
  //  15 · Merci
  // =========================================================================
  {
    const s = pres.addSlide({ masterName: 'NUIT_FIN', sectionTitle: 'Conclusion' });
    hexa(s, 1.55, 1.58, 1.15, { fill: K.teal, texte: 'g', size: 40 });
    s.addText('Merci !', { placeholder: 'title' });
    txt(s, 'Vos questions ?', { x: 2.47, y: 2.0, w: 6, h: 0.5, fontSize: 28, color: K.tealGlow });
    const retenir = [
      ['01', "Un contrat d'abord", 'Le .proto décrit tout ; le code client et serveur est généré'],
      ['02', 'Compact et rapide', 'Protobuf + HTTP/2 : une réponse 10× plus petite qu\'en XML-RPC'],
      ['03', 'Le streaming natif', 'Le serveur pousse les données en direct, sans redemander'],
      ['04', 'Le bon outil', 'Idéal entre microservices ; gRPC-Web pour le navigateur'],
    ];
    txt(s, 'À RETENIR', { x: MX + 0.2, y: 3.15, w: 4, h: 0.3, fontFace: MONO, fontSize: 13, color: K.amberLight, charSpacing: 1.5 });
    const rw = (CW - 0.4 - 3 * 0.3) / 4;
    retenir.forEach(([n, t, d], i) => {
      const rx = MX + 0.2 + i * (rw + 0.3);
      carte(s, rx, 3.55, rw, 1.95, { fill: K.panel, line: K.pline, nuit: true });
      txt(s, n, { x: rx + 0.25, y: 3.75, w: 1, h: 0.3, fontFace: MONO, fontSize: 14, bold: true, color: K.tealGlow });
      txt(s, t, { x: rx + 0.25, y: 4.08, w: rw - 0.5, h: 0.38, fontSize: 17, bold: true, color: 'FFFFFF' });
      txt(s, d, { x: rx + 0.25, y: 4.5, w: rw - 0.45, h: 0.85, fontSize: 13, color: K.ptext });
    });
    txt(s, 'Medoune MASSALY · Alioune DIOUF · Master 1 Web Services · UASZ', { x: MX + 0.2, y: 6.05, w: 8, h: 0.32, fontSize: 14, color: K.pmuted });
    txt(s, SITE.replace('https://', ''), { x: MX + 0.2, y: 6.42, w: 8, h: 0.32, fontFace: MONO, fontSize: 14, color: K.tealGlow });
    s.addNotes(
      "Pour conclure : gRPC part d'un contrat dont on génère le code, il est compact et rapide grâce à Protobuf et HTTP/2, il gère le streaming " +
      "nativement, et il trouve sa place entre microservices plutôt que dans le navigateur. Merci de votre attention ; nous répondons à vos questions.");
  }

  await pres.writeFile({ fileName: SORTIE });
  await appliquerTheme(SORTIE);
  console.log('Écrit : ' + SORTIE);
}

// ---------------------------------------------------------------------------
//  Couleurs du thème PowerPoint (pptxgenjs ne sait pas les écrire)
// ---------------------------------------------------------------------------
async function appliquerTheme(fichier) {
  const fs = require('fs');
  const zip = await JSZip.loadAsync(fs.readFileSync(fichier));
  const nom = 'ppt/theme/theme1.xml';
  let xml = await zip.file(nom).async('string');
  const c = (tag, hex) => `<a:${tag}><a:srgbClr val="${hex}"/></a:${tag}>`;
  const schema = '<a:clrScheme name="gRPC plan technique">' +
    c('dk1', K.ink) + c('lt1', 'FFFFFF') + c('dk2', K.night) + c('lt2', K.bg) +
    c('accent1', K.teal) + c('accent2', K.amber) + c('accent3', K.green) + c('accent4', K.red) +
    c('accent5', K.violet) + c('accent6', K.ink2) + c('hlink', K.tealStrong) + c('folHlink', K.muted) +
    '</a:clrScheme>';
  xml = xml.replace(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/, schema);
  xml = xml.replace(/(<a:theme\b[^>]*\bname=")[^"]*(")/, '$1gRPC plan technique$2');
  zip.file(nom, xml);
  // On recopie sans les entrées « dossier », que certains services en ligne refusent
  const propre = new JSZip();
  for (const [n, f] of Object.entries(zip.files)) {
    if (!f.dir) propre.file(n, await f.async('nodebuffer'), { createFolders: false });
  }
  fs.writeFileSync(fichier, await propre.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

construire().catch((e) => { console.error(e); process.exit(1); });
