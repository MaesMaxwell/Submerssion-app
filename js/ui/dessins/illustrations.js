/** Illustrations des cartes (chaînes SVG constantes), remplaçables par les images déclarées. */
import { fond, image as chargee } from '../scene/pixels.js';
import { DECORS } from './decors.js';
import { silhouette } from './personnages.js';

const E = '#10222a';
const cadre = (contenu, fond, vue = '0 0 200 100') => `<svg viewBox="${vue}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect x="-2000" y="-1000" width="4000" height="2000" fill="${fond}"/>${contenu}</svg>`;
const vague = (y, c) => `<path d="M-1000 ${y}${'q12-6 25 0t25 0 '.repeat(44)}V1000H-1000Z" fill="${c}"/>`;

const SCENES = {
  mouette: () => cadre(`<circle cx="154" cy="28" r="16" fill="#ffc928"/><path d="M92 92V62h22v30" fill="#6b5137"/><path d="M76 52q4-22 24-20 6-10 17-6 9 4 7 13l14 6-15 3q-4 18-25 17-16-1-22-13Z" fill="#f6f7f2" stroke="${E}" stroke-width="2"/><path d="M84 52q14 12 32 0" fill="#9fb0b4" stroke="${E}" stroke-width="2"/><circle cx="114" cy="36" r="2.4" fill="${E}"/><path d="M104 27l2-13h16l1 14Z M99 28l30 1" fill="${E}" stroke="${E}" stroke-width="3"/>${vague(88, '#10555a')}`, '#d9b45c'),
  nuit: () => cadre(`<circle cx="150" cy="30" r="15" fill="#f2f5ee"/><circle cx="143" cy="25" r="14" fill="#0b1a26"/><path d="M30 20v1M60 36v1M96 14v1M120 42v1M180 56v1M44 56v1" stroke="#f2f5ee" stroke-width="3" stroke-linecap="round"/><path d="M66 74h74l-8 10H74Z" fill="#6b5137"/><path d="M102 74V36l22 30h-22" fill="#c4cfc4" stroke="#f2f5ee" stroke-width="2"/>${vague(82, '#062a32')}`, '#0b1a26'),
  /* Nature morte sobre : une gamelle vide, rien d'autre. */
  faim: () => cadre(`<path d="M0 66h200v34H0Z" fill="#6b5137"/><path d="M0 76h200M0 89h200M52 66v10M140 76v13M84 89v11" stroke="${E}" stroke-width="1" opacity=".55"/><path d="M50 50q4 22 42 22t42-22Z" fill="#9fb0b4" stroke="${E}" stroke-width="2"/><ellipse cx="92" cy="50" rx="42" ry="9" fill="#cfd8d8" stroke="${E}" stroke-width="2"/><ellipse cx="92" cy="51" rx="31" ry="5" fill="#6d7b80"/>`, '#46585c'),
  // Deuil : un chapeau seul sur une mer calme. Jamais de corps.
  deuil: () => cadre(`<circle cx="154" cy="30" r="12" fill="#cfd8d8" opacity=".7"/>${vague(70, '#24505a')}<ellipse cx="96" cy="70" rx="38" ry="6" fill="#062a32" opacity=".5"/><path d="M76 66q2-22 20-22t20 22Z" fill="#6b5137" stroke="${E}" stroke-width="2"/><path d="M60 67q36 8 72 0" stroke="#6b5137" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M50 82h32M118 80h36M84 90h30" stroke="#bfe3d8" stroke-width="2" stroke-linecap="round" opacity=".6"/>`, '#7d8a8e'),
  // Victoire : soleil, colline sèche, fanions et ceux qui sont arrivés.
  victoire: (gens = []) => {
    const rayons = Array.from({ length: 12 }, (_, i) => `<path d="M100 40l-9-130h18Z" fill="#fff3bd" transform="rotate(${i * 30} 100 40)"/>`).join('');
    const fanions = Array.from({ length: 12 }, (_, i) => `<path d="M${6 + i * 16} ${8 + (i % 4 === 1 || i % 4 === 2 ? 5 : 0)}h10l-5 11Z" fill="${['#b4302a', '#1d4f73', '#157a4c'][i % 3]}"/>`).join('');
    const n = Math.min(9, gens.length);
    const foule = gens.slice(0, n).map((id, i) => silhouette(id, 100 + (i - (n - 1) / 2) * 17, 86 + (i % 2) * 6)).join('');
    return cadre(`${rayons}<circle cx="100" cy="40" r="18" fill="#ffc928"/>${fanions}<path d="M-1000 100V84Q20 62 100 66T1200 84V100Z" fill="#6d9a46" stroke="${E}" stroke-width="2"/><path d="M168 70V26" stroke="${E}" stroke-width="3"/><path d="M168 27h-28l8 8-8 8h28Z" fill="#ffc928" stroke="${E}" stroke-width="2"/>${foule}`, '#8fd0e8');
  },
  tempete: () => cadre(`<path d="M10 34q0-18 24-14 10-18 34-6 24-12 38 6 26-8 32 14Z" fill="#46585c"/><path d="M112 36l-14 22h14l-10 24 32-32h-16l12-14Z" fill="#ffc928"/><path d="M0 80q30-34 56-6 16-18 40 4 30-30 58 0 18-16 46-8v30H0Z" fill="#10555a"/>`, '#24394d'),
};

/** Une scène par dilemme : aucun dessin n'est partagé. Repère 200 x 100, mer à y = 76. */
const trait = (d, l = 3, c = E) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round"/>`;
const plein = (d, c) => `<path d="${d}" fill="${c}" stroke="${E}" stroke-width="1.5" stroke-linejoin="round"/>`;
const rond = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${E}" stroke-width="1.5"/>`;
const tete = (x, y, r = 6, c = '#e0b48c') => rond(x, y, r, c);
const BOIS = '#a27a4a';
const GRIS = '#9fb0b4';
const MUR = '#e9eee6';
const ROUGE = '#b4302a';
const OR = '#ffc928';
const SOMBRE = '#46585c';
const VERT = '#3f6b45';
/** Buste : corps arrondi et tête, posé en (x, y). */
const buste = (x, y, c) => plein(`M${x - 9} ${y}q-1-20 9-20t9 20Z`, c) + tete(x, y - 26, 7) + trait(`M${x - 3} ${y - 26}v.5M${x + 3} ${y - 26}v.5`, 2);
const caisse = (x, y, c = BOIS, l = 24, h = 18) => plein(`M${x} ${y}h${l}v${h}h${-l}Z`, c) + trait(`M${x} ${y}l${l} ${h}M${x + l} ${y}l${-l} ${h}`, 1);
const poisson = (x, y, c = GRIS) => plein(`M${x - 9} ${y}q10-10 21 0q-11 10-21 0l-8-6v12Z`, c) + rond(x + 6, y - 1, 1, E);

const RENCONTRES = {
  // Une porte avec sa poignée et ses panneaux ; quelqu'un fait de grands signes.
  naufrage: () => plein('M52 82l12-16h92l-10 16Z', BOIS) + trait('M68 78l7-9h26l-6 9ZM108 78l6-9h26l-6 9Z', 1.5) + rond(143, 74, 2.5, OR)
    + buste(92, 70, '#4f8fb5') + trait('M84 56L70 34M100 56l16-22', 5) + trait('M62 28l4 6M124 28l-4 6', 2),
  // Couché sur une planche, bandage rouge, sac serré.
  'blesse-inconnu': () => plein('M30 76h140l-6 9H36Z', BOIS) + plein('M58 76q4-18 38-16l34 6v10Z', '#8a9f45') + tete(48, 64, 10)
    + trait('M39 60l19-4', 5, MUR) + rond(43, 59, 2.5, ROUGE) + plein('M94 50q14-8 24 4l-2 16H96Z', '#c99a3b') + trait('M82 66l18 2', 6, '#e0b48c') + trait('M140 66v-6l16-2', 5, SOMBRE),
  // Brume, rochers, un cri.
  'enfant-bouee': () => plein('M14 90L34 46l12 18 12-10 16 36Z', SOMBRE) + plein('M142 90l18-38 10 16 8-6 16 28Z', SOMBRE)
    + rond(100, 74, 11, ROUGE) + rond(100, 74, 4, '#a9c6c4') + tete(100, 58, 5) + trait('M106 62l8-10', 3)
    + trait('M118 40q8 8 0 18M128 32q14 17 0 34', 3, MUR) + trait('M0 34h90M60 50h120M10 66h70M126 78h70', 8, 'rgba(242,245,238,.75)'),
  epave: () => plein('M40 80q60-66 124 0Z', SOMBRE) + trait('M102 30v26M70 62q32-10 66 0', 2, GRIS) + trait('M80 46l-8-10M96 40l-2-12M114 42l6-11', 3, MUR)
    + plein('M150 62l22-14 4 6-22 14Z', BOIS),
  'cloche-musee': () => caisse(36, 62, BOIS, 40, 22) + plein('M84 30h48v44H84Z', OR) + plein('M90 36h36v32H90Z', '#6fb6dd') + plein('M90 68l12-18 10 10 8-6 6 14Z', VERT)
    + plein('M144 80q-12-14 2-24v-10h14v10q14 10 2 24Z', '#c25a46') + plein('M172 82q-10-14 4-20q14 6 4 20Z', '#d9b45c'),
  pecheurs: () => buste(78, 76, '#d9b45c') + buste(122, 76, '#c25a46') + trait('M70 62L52 46M130 62l18-16', 4)
    + plein('M44 68h112l-18 20H62Z', BOIS) + trait('M50 80L24 96M150 80l26 16', 4),
  filets: () => trait('M104 4L60 52M104 4l52 50', 2) + trait('M60 52q48 50 96 2M70 60q40 30 76 2M80 68q30 18 56 0M80 48l12 30M104 46v36M130 48l-10 30', 1.5)
    + poisson(96, 62) + poisson(120, 70, OR) + poisson(46, 82) + poisson(166, 82) + plein('M168 40l14 18-18 2Z', SOMBRE),
  meduses: () => [[50, 56, '#c9a0d8'], [100, 42, '#ff8fa3'], [150, 60, '#c9a0d8'], [78, 82, '#ff8fa3'], [126, 80, '#c9a0d8']]
    .map(([x, y, c]) => plein(`M${x - 17} ${y}q0-22 17-22t17 22q-8-6-17 0q-9-6-17 0Z`, c) + trait(`M${x - 10} ${y + 2}q-5 7 0 14M${x} ${y + 2}q5 8 0 16M${x + 10} ${y + 2}q-5 7 0 14`, 2)).join(''),
  'radeau-pille': () => plein('M24 74h152v10H24Z', BOIS) + caisse(36, 52) + caisse(62, 56, '#c99a3b', 20, 18) + caisse(46, 34, BOIS, 22, 18)
    + plein('M92 74q10-24 42-20t34 20Z', '#a34f3d') + tete(102, 60) + tete(122, 52) + tete(142, 62, 5) + trait('M99 60h6M119 52h6M139 62h5', 1.5)
    + trait('M150 34h10l-10 10h10M166 18h8l-8 8h8', 2.5),
  'medecin-isole': () => plein('M34 76h132v10H34Z', BOIS) + plein('M46 40h58v36H46Z', MUR) + plein('M58 66l30-22a5 5 0 0 1 7 1l3 4a5 5 0 0 1-1 7L67 78a5 5 0 0 1-7-1l-3-4a5 5 0 0 1 1-7Z', '#d9b08c') + plein('M71 56l9-7 8 11-9 7Z', '#f2e2b4') + buste(136, 76, '#7d8a8e')
    + trait('M127 60l-20-2', 5) + trait('M133 50q3-3 6 0', 1.5),
  'canot-militaire': () => plein('M36 62h128l-20 26H58Z', '#6d7f3a') + caisse(58, 42, '#8d999c', 32, 20) + caisse(96, 46, '#8d999c', 30, 16) + rond(74, 52, 4, OR) + rond(111, 54, 3, OR)
    + plein('M140 58l3-10 3 7 9 0-7 6 3 9-8-5-8 5 3-9-7-6 9 0Z', MUR) + trait('M30 54l22 26', 4),
  bouteille: () => plein('M70 82l14-22 16 8 12-14 22 28Z', SOMBRE) + plein('M94 56l6-8 4 6 4-5 2 9Z', '#e59a5c')
    + rond(100, 36, 9, '#7d8a8e') + rond(108, 24, 12, '#8d999c') + rond(124, 14, 14, GRIS) + trait('M40 84l6-10 6 10M154 84l8-14 8 14', 3),
  tonneau: () => `<g transform="rotate(-14 100 62)">${plein('M76 36h48q18 26 0 52H76q-18-26 0-52Z', BOIS)}${trait('M70 50h60M70 74h60M90 36v52M110 36v52', 2)}${rond(100, 62, 6, E)}</g>`
    + trait('M140 34q-8-8 0-16t0-12M158 42q-8-8 0-16', 2.5, VERT),
  fiole: () => [['#8fc7ae', 70], [ROUGE, 90], [OR, 110], ['#c9a0d8', 130]].map(([c, x]) => plein(`M${x - 6} 74V46l3-4V30h6v12l3 4v28Z`, c) + plein(`M${x - 4} 24h8v6h-8Z`, BOIS)).join('')
    + plein('M54 62h94v24H54Z', BOIS) + trait('M54 74h94', 1.5) + trait('M96 16q0-8 8-8t8 7q0 5-8 8v4M104 36v1', 3),
  // Deux équipiers face à face, un sac disputé entre eux.
  dispute: () => buste(58, 84, '#c25a46') + buste(142, 84, '#4f8fb5') + plein('M88 56q12-10 24 0l4 22H84Z', '#c99a3b') + trait('M66 70l20-4M134 70l-20-4', 5)
    + trait('M52 46l10 4M148 46l-10 4', 2.5) + trait('M92 14l8 12-10 2 10 12M116 20l-6 10', 3, ROUGE),
  // Veillée morne autour d'un petit feu.
  chanson: () => plein('M34 84q0-30 16-30t14 30Z', '#7d8a8e') + tete(54, 50, 8) + plein('M136 84q0-30 14-30t16 30Z', '#6d5a99') + tete(146, 50, 8)
    + trait('M51 53h7M142 53h7', 1.5) + plein('M86 76q2-20 14-32q0 12 8 14q10 8 6 18Z', '#e59a5c') + plein('M94 76q2-10 8-16q8 10 4 16Z', OR) + trait('M80 82l40-8M80 74l40 8', 4),
  oiseaux: () => trait('M62 86V44M138 86V44M50 52h100M62 72l76-28', 4, '#6b5137') + [[84, 44], [116, 44]].map(([x, y]) => plein(`M${x - 12} ${y}h24l-5 8h-14Z`, BOIS) + rond(x - 4, y - 3, 4, MUR) + rond(x + 5, y - 3, 4, MUR)).join('')
    + trait('M28 28q8-10 16 0q8-10 16 0M92 16q7-8 13 0q7-8 13 0M140 32q8-10 16 0q8-10 16 0M70 30q5-6 10 0q5-6 10 0'),
  marchand: () => trait('M62 66V22M138 66V22', 3) + plein('M54 22h92l-6 12q-10-6-20 0t-20 0-20 0-20 0Z', ROUGE) + buste(100, 70, '#9a72a8') + caisse(64, 52, BOIS, 20, 14) + rond(128, 56, 8, OR) + plein('M140 52h10v14h-10Z', VERT) + plein('M40 66h120l-16 22H56Z', BOIS),
  pirates: () => trait('M100 80V8', 4) + plein('M104 12q50 14 56 50l-56 4Z', E) + plein('M96 20q-36 16-42 46l42 2Z', '#24394d') + trait('M118 36l20 18M138 36l-20 18', 4, MUR)
    + plein('M36 72h132l-18 16H54Z', SOMBRE) + rond(68, 78, 4, E) + rond(94, 78, 4, E) + rond(120, 78, 4, E),
  'maison-flottante': () => `<g transform="rotate(-9 100 70)">${plein('M62 86V46h76v40Z', MUR)}${plein('M52 48l48-34 48 34Z', '#a34f3d')}${plein('M90 58h20v28H90Z', E)}${plein('M110 58l16 6v26l-16-4Z', BOIS)}${caisse(68, 54, '#6fb6dd', 14, 14)}</g>`,
  chien: () => plein('M44 86l20-30h72l20 30Z', '#a34f3d') + plein('M82 56V42q4-6 12-4h16v-8q6-10 16-4l8 8-4 8h-10v14h-6V46H94v10Z', BOIS) + rond(122, 30, 1.5, E) + plein('M110 24l-4 14 9-7Z', '#6b4a2e') + trait('M82 44q-12-4-10-16', 4),
  // La statue : une tête couronnée de feuilles sur son socle, un coffret au pied.
  statue: () => plein('M76 86V66h48v20Z', GRIS) + plein('M82 66q-8-46 18-46t18 46Z', GRIS) + trait('M80 30q20-16 40 0', 4, VERT) + trait('M90 38h6M106 38h6M100 40v12M92 57h16', 2) + caisse(132, 68, '#c99a3b', 22, 14) + rond(143, 75, 2.5, OR),
  // Entrepôt : toit de tôle, fenêtres et grandes flammes, fumée noire.
  'orage-loin': () => rond(70, 18, 14, '#46585c') + rond(94, 8, 18, SOMBRE) + rond(126, 12, 16, '#46585c')
    + plein('M70 46q-8-26 14-38q-2 16 8 20q4-20 20-26q-6 20 10 26q2-8 8-12q14 20 0 34Z', '#e0602f') + plein('M84 46q-2-14 10-22q0 10 8 10q2-10 10-14q10 16 0 26Z', OR)
    + plein('M36 84V52l20-10v10l20-10v10l20-10v10l20-10v10l20-10v10l28-8v40Z', '#8d999c') + plein('M50 62h16v12H50ZM80 62h16v12H80ZM110 62h16v12h-16Z', '#e59a5c') + plein('M140 62h16v24h-16Z', E)
    + plein('M20 84h168l-8 8H30Z', '#5d6f73'),
  // Quelqu'un tient une carte marine déployée, marquée d'une croix.
  cartographe: () => plein('M28 82h144v8H28Z', BOIS) + buste(100, 70, VERT) + plein('M87 36q13-14 26 0l8 3H79Z', '#6b4a2e')
    + plein('M52 52l32-6 32 8 32-6v30l-32 6-32-8-32 6Z', '#f2e2b4') + trait('M62 72q10-16 22-8t22 4', 1.5) + trait('M124 60l10 10M134 60l-10 10', 3, ROUGE) + rond(52, 66, 5, '#e0b48c') + rond(148, 62, 5, '#e0b48c'),
};

/** Ce qu'on aperçoit avant de savoir : une vue par titre de rencontre. */
const LOIN = [
  () => plein('M86 62q4-18 14-18t14 18Z', SOMBRE) + trait('M100 44V26l12 6-12 5', 2) + trait('M20 40h60M126 52h56', 5, 'rgba(242,245,238,.7)'),
  () => plein('M100 20l6 22 22 6-22 6-6 22-6-22-22-6 22-6Z', OR) + trait('M60 66h24M118 68h30M74 74h16M112 76h18', 3, MUR),
  () => plein('M70 72l16-26 12 14 10-8 22 20Z', '#7d8a8e') + trait('M20 30h100M70 48h110M30 62h90', 9, 'rgba(242,245,238,.85)') + trait('M148 26q8 8 0 16M158 20q14 14 0 28', 3),
  () => rond(100, 50, 36, '#6fb6dd') + plein('M82 62l8-18h14l4 8 12 2-4 8Z', SOMBRE) + trait('M100 14v10M100 76v10M64 50h10M126 50h10', 2) + trait('M127 76l22 18', 9, '#6b4a2e'),
  () => [[30, 84, 34], [70, 74, 26], [104, 66, 20], [132, 60, 14], [154, 56, 9]].map(([x, y, l]) => plein(`M${x} ${y}l${l} ${-l / 6} 2 6-${l} ${l / 6}Z`, BOIS)).join(''),
  () => plein('M36 78q30-22 92-14q20 2 36 14q-60 18-128 0Z', '#0b2a33') + plein('M96 62l8-22 12 24Z', '#0b2a33') + trait('M26 70q12-6 24-2M164 66q10-3 18 1', 2, MUR),
];

/** Le bandeau en pixel art de la clé, ou une chaîne vide s'il n'est pas chargé. */
function bandeau(cle, dedans = '') {
  const style = fond(cle);
  return style ? `<div class="px-art" style="${style}">${dedans}</div>` : '';
}

/** Les survivants posés sur le bandeau de victoire, aux places prévues par l'image. */
function arrives(gens = []) {
  const places = chargee('cartes/victoire')?.places ?? [];
  return places.slice(0, gens.length).map(([x, y], n) => {
    const perso = fond(`scene/persos/${gens[n]}`);
    return perso ? `<span class="px-perso" style="${perso};--x:${x - 12};--y:${y - 27}"></span>` : '';
  }).join('');
}

const CIELS = { matin: 'petit_matin', apresMidi: 'fin_apres_midi', tempete: 'tempete', nuit: 'nuit' };

/**
 * La nuit à bord, composée des images de la scène : sa lumière, sa pluie et ceux qui
 * sont vraiment là. Chaîne vide si une image manque (le dessin SVG prend le relais).
 * `scene` : { lumiere, pluie, equipage }.
 */
function aBord({ lumiere = 'nuit', pluie = false, equipage = [] }) {
  const nuit = lumiere === 'nuit';
  const dossier = `scene/${CIELS[lumiere] ?? 'nuit'}`;
  // Sous la pluie, pas d'étoiles : le ciel couvert de la tempête, assombri la nuit.
  const ciel = pluie ? 'scene/tempete' : dossier;
  const barge = nuit ? 'scene/radeau/nuit' : 'scene/radeau/jour';
  const places = chargee('scene/radeau/jour')?.places;
  const cles = [`${ciel}/ciel`, `${dossier}/lointain`, `${dossier}/mer`, barge, ...equipage.slice(0, places?.length ?? 0).map((id) => `scene/persos/${id}`)];
  if (!places || !cles.every((c) => chargee(c))) return '';
  const poser = (cle, x, y, { l, classe = '' } = {}) => {
    const style = fond(cle);
    return style ? `<span class="px-case ${classe}" style="${style};--x:${x};--y:${y}${l ? `;--l:${l};--n:${chargee(cle).l / l}` : ''}"></span>` : '';
  };
  const horizon = 34;
  const [x0, y0] = [16, 10]; // coin du radeau : sa flottaison (64, 70) au bas du bandeau
  const gens = equipage.slice(0, places.length).map((id, n) => ({ id, p: places[n] })).sort((a, b) => a.p[1] - b.p[1])
    .map(({ id, p: [x, y] }) => poser(`scene/persos/${id}`, x0 + x - 12, y0 + y - 27)).join('');
  const lampes = nuit ? poser('scene/radeau/lanterne', x0 + 57, y0 + 17) + poser('scene/radeau/lanterne', x0 + 115, y0 + 46) : '';
  const couvert = pluie && nuit ? 'px-nuit' : '';
  return `<div class="px-art px-bord">${poser(`${ciel}/ciel`, 0, horizon - 320, { l: 160, classe: couvert })}`
    + `${poser(`${dossier}/lointain`, 0, horizon - 40, { l: 160 })}${poser(`${dossier}/mer`, 0, horizon, { l: 160 })}`
    + `${poser(barge, x0, y0)}${gens}${lampes}${pluie ? poser('scene/tempete/pluie', 0, 0, { l: 160 }) : ''}</div>`;
}

/**
 * Dessin d'une carte. `cle` : « mouette », « nuit », « faim », « deuil », « victoire », « loin:<n> »,
 * « ile:<decor>:<id> » ou « mer:<genre>:<id du dilemme> ». Une clé inconnue donne la mouette,
 * jamais un trou. `gens` : ids des survivants, pour la victoire.
 */
export function illustration(cle, gens, scene = {}) {
  const [famille, genre, id] = String(cle ?? '').split(':');
  const cleImage = { quai: `cartes/quai/${genre}`, tempete: genre ? `cartes/tempete/${genre}` : 'cartes/tempete', ile: `cartes/iles/${id}`, mer: `cartes/dilemmes/${id}`, loin: `cartes/loin/${genre}`, epreuve: `cartes/epreuves/${genre}` }[famille]
    ?? `cartes/${famille}`;
  const enImage = (famille === 'nuit' && aBord(scene)) || bandeau(cleImage, famille === 'victoire' ? arrives(gens) : '');
  if (enImage) return enImage;
  if (famille === 'ile') {
    // Fond débordant : « meet » montre toujours le dessin entier.
    const haut = ['clocher', 'vergers', 'phare', 'refuge'].includes(genre);
    return cadre(`<circle cx="120" cy="${haut ? -270 : -170}" r="20" fill="#ffe08a"/>${(DECORS[genre] ?? DECORS.rocher)()}${vague(haut ? 6 : -4, '#10555a')}`,
      '#a9c6c4', haut ? '-150 -310 300 320' : '-130 -212 260 220');
  }
  if (famille === 'mer') {
    const dessin = RENCONTRES[id] ?? RENCONTRES.epave;
    return cadre(vague(76, '#10555a') + dessin() + vague(90, '#0b3f47'), '#a9c6c4');
  }
  if (famille === 'loin') {
    const dessin = LOIN[Number(genre)] ?? LOIN[0];
    return cadre(vague(62, '#10555a') + dessin() + vague(90, '#0b3f47'), '#a9c6c4');
  }
  // Sans image, une épreuve garde le ciel d'orage dessiné.
  return (SCENES[famille === 'epreuve' ? 'tempete' : famille] ?? SCENES.mouette)(gens);
}
