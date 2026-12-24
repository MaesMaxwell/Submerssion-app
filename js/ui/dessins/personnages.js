/**
 * Silhouettes et portraits des 19 personnages (dessins remplaçables par images).
 * Chacun a sa carrure, son visage et un objet à lui : on les distingue sans le chapeau.
 * Les chaînes SVG sont des constantes : aucune donnée saisie n'y entre.
 */
import { images } from '../../contenu/images.js';
import { el } from '../dom.js';
import { logErreur } from '../../commun/journal.js';

const E = '#10222a';
const PEAUX = ['#e0b48c', '#c98f68', '#f0caa6', '#a8714e'];

const p = (d, c, l = 1) => `<path d="${d}" fill="${c}" stroke="${E}" stroke-width="${l}"/>`;
const t = (d, c = E, l = 1.5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${l}" stroke-linecap="round"/>`;
const o = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${E}" stroke-width="1"/>`;

// Coiffes et visage : la tête est centrée en (0, -22), rayon 6,5.
const bonnet = (c) => p('M-7-25q7-10 14 0Z', c) + t('M-9-25h18', c, 2);
const casquette = (c) => p('M-7-26q7-11 14 0Z', c) + t('M-8-26H10', E, 2.5);
const lunettes = o(-2.8, -22, 2.6, 'none') + o(2.8, -22, 2.6, 'none') + t('M-.4-22h.8', E, 1);
const barbe = (c, bas = -12) => p(`M-6-21Q-5 ${bas} 0 ${bas}Q5 ${bas} 6-21Q0-17-6-21Z`, c);
const moustache = (c) => t('M-4.5-18.5q2.5-2 4.5 0q2-2 4.5 0', c, 2);
const sourire = t('M-2.5-18.5q2.5 2 5 0', E, 1);
const moue = t('M-2.5-17.5q2.5-2 5 0', E, 1);

/** Couleur du ciré, taille, carrure, puis tout ce qui le distingue. */
const ALLURES = {
  // Bouée autour de la taille.
  marcel: ['#c25a46', 1, 1, () => bonnet('#24424e') + moustache('#5a3a22') + t('M-11-7q11 8 22 0', '#f6f7f2', 5) + t('M-7-4.5v1M7-4.5v1', '#b4302a', 4)],
  // Queue de cheval et sandwich.
  sophie: ['#4f8fb5', 1, 0.9, () => p('M-7-23q0-9 7-8q7-1 7 8q-4-5-7-4q-3-1-7 4Z', '#a8542c') + p('M6-26q9 0 6 12q-2-7-6-8Z', '#a8542c') + sourire + p('M7-9h10l-5-7Z', '#e8c27a')],
  // Vieux : cache-œil, barbe courte grise, canne.
  henri: ['#8a9f45', 0.96, 1, () => barbe('#d8d8d2', -13) + t('M-7-26L7-21', E, 1) + o(2.8, -22.5, 2.4, E) + t('M12-14v14M12-14q0-4 4-3', '#6b4a2e', 2)],
  // Enfant : couettes et doudou.
  emma: ['#ffc928', 0.74, 1, () => p('M-6-25q6-8 12 0q-6-3-12 0Z', '#6b3f22') + o(-8.5, -23, 3.2, '#6b3f22') + o(8.5, -23, 3.2, '#6b3f22') + sourire + o(10, -8, 3.5, '#b08a5a') + o(10, -13, 2.5, '#b08a5a')],
  // Large, joues rouges, fourchette.
  paul: ['#d6cfbc', 1, 1.5, () => t('M-3-29q3-2 6 0', '#6b4a2e', 2) + o(-4, -19.5, 1.5, '#e07a5f') + o(4, -19.5, 1.5, '#e07a5f') + t('M-2-17.5h4', E, 1) + t('M12 0v-20M9-24v4h6v-4M12-24v4', '#cfd8d8', 1.5)],
  // Son seau.
  thomas: ['#9a72a8', 1.02, 0.95, () => p('M-6.5-25q1-9 8-7q6 0 5 8q-5-5-13-1Z', '#2e2a26') + moue + p('M7-11h11l-2 11h-7Z', '#9fb0b4') + t('M7-11q5.5-7 11 0', E, 1)],
  // Grosse chevelure rousse et bouteille.
  julie: ['#e07a5f', 1, 0.9, () => o(-7, -25, 4.5, '#c0472b') + o(7, -25, 4.5, '#c0472b') + o(0, -29.5, 5, '#c0472b') + o(-8, -19, 3.5, '#c0472b') + o(8, -19, 3.5, '#c0472b') + sourire + p('M10 0v-10l2-3v-4h2v4l2 3V0Z', '#3f6b45')],
  // Crâne rasé, gros sourcils, pierre au cou.
  pierre: ['#7d8a8e', 1.05, 1.15, () => t('M-5-25.5l4 1.5M5-25.5l-4 1.5', E, 2) + moue + t('M-4-15L0-8l4-7', '#c99a3b', 1) + p('M-5-8l3-4h6l2 6-4 3-6-1Z', '#5d6b70')],
  // Chignon gris, lunettes, harpon.
  marguerite: ['#7f82bd', 0.92, 1, () => p('M-7-23q0-9 7-8q7-1 7 8q-7-6-14 0Z', '#d8d8d2') + o(0, -32, 3.5, '#d8d8d2') + lunettes + sourire + t('M13 2v-38', '#6b4a2e', 2) + p('M13-42l4 9h-8Z', '#cfd8d8')],
  // Casquette, barbe noire, pipe.
  'capitaine-dubois': ['#24424e', 1.06, 1.1, () => casquette('#f6f7f2') + barbe('#2e2a26', -11) + t('M4-18l7 2', '#6b4a2e', 1.5) + p('M10-19h4v4h-3Z', '#6b4a2e')],
  // Marinière et lunettes de nage.
  'marin-leclerc': ['#e9eee6', 1.02, 0.95, () => t('M-6-12h12M-6.5-7h13M-7-2h14', '#1d4f73', 2.5) + t('M-7-26h14', E, 1) + o(-3, -27, 2.3, '#6fb6dd') + o(3, -27, 2.3, '#6fb6dd') + sourire],
  // Lunettes, croix rouge, stéthoscope.
  'dr-martin': ['#f6f7f2', 1, 0.95, () => p('M-6.5-25q4-9 13 0q-7-3-13 0Z', '#5a3a22') + lunettes + moue + t('M-4-15q-1 9 5 9', E, 1) + o(2, -6, 2, '#9fb0b4') + p('M2-13h3v3h3v3h-3v3h-3v-3h-3v-3h3Z', '#b4302a', 0)],
  // Chapeau à larges bords et carte à la main.
  'explorer-morgan': ['#b08a5a', 1.04, 1, () => p('M-12-26q12 4 24 0l-6-2q-1-8-6-6q-5-2-6 6Z', '#6b4a2e') + sourire + p('M5-13l13-3v11l-13 3Z', '#f2e2b4') + t('M8-9l3 1 4-4', '#b4302a', 1)],
  // Toque haute et louche.
  'chef-antoine': ['#e9eee6', 1, 1.1, () => p('M-6-27v-6q-5-6 2-7q4-5 8 0q7 1 2 7v6Z', '#f6f7f2') + moustache('#2e2a26') + t('M-3-14v10M3-14v10', '#9fb0b4', 1) + t('M13-22v16', '#cfd8d8', 2) + o(13, -4, 3.5, '#9fb0b4')],
  // Suroît jaune et poisson.
  'pecheur-rodriguez': ['#d9b45c', 1, 1.05, () => p('M-10-23q1-12 10-11q9-1 10 11q-4-4-10-3q-6-1-10 3Z', '#ffc928') + moustache('#2e2a26') + p('M5-8q7-7 13 0q-6 7-13 0l-4-4v8Z', '#9fb0b4') + o(14.5, -9, 0.8, E)],
  // Grande moustache blanche, épaulettes, canard de bain.
  'amiral-neptune': ['#1d4f73', 1.08, 1.1, () => casquette('#1d4f73') + t('M-9-17q4-4 9-1q5-3 9 1', '#f6f7f2', 3) + t('M-10-14h6M4-14h6', '#ffc928', 3) + o(12, -5, 4, '#ffc928') + o(14, -10, 2.5, '#ffc928') + p('M16-11l4 1-4 2Z', '#e59a5c')],
  // Cheveux dressés, lunettes de soudeur, éclair.
  'genie-tesla': ['#8fc7ae', 0.98, 0.9, () => p('M-7-24l-3-10 5 4 1-8 4 6 4-7 1 8 6-4-3 11q-7-5-15 0Z', '#e8e4d8') + o(-3, -22, 3, '#e59a5c') + o(3, -22, 3, '#e59a5c') + sourire + p('M13-20l-5 10h4l-2 9 8-12h-4l3-7Z', '#ffc928')],
  // Auréole, cicatrice, pansements.
  'survivant-immortel': ['#3fa58a', 1.04, 1.1, () => '<ellipse cy="-33" rx="8" ry="2.5" fill="none" stroke="#ffc928" stroke-width="2.5"/>' + t('M2-27l3 9M2-24l3-1M3-21l3-1', '#8a3b2c', 1) + barbe('#5a3a22', -14) + t('M-6-11l6 4M-6-7l6-4', '#e9eee6', 2)],
  // Chapeau pointu, longue barbe, bâton.
  'sage-merlin': ['#6d5a99', 1, 1, () => p('M-10-26L3-46l7 20q-10-4-20 0Z', '#6d5a99') + o(0, -34, 1.5, '#ffc928') + barbe('#f6f7f2', -4) + t('M14 2v-32', '#6b4a2e', 2.5) + o(14, -33, 3, '#8fc7ae')],
};

const indice = (id) => Math.max(0, Object.keys(ALLURES).indexOf(id));

/** Silhouette posée en (x, y) ; `neuf` la fait tomber sur le radeau. */
export function silhouette(id, x, y, { neuf = false, parti = false } = {}) {
  const [couleur, taille, carrure, details] = ALLURES[id] ?? ['#d6cfbc', 1, 1, () => ''];
  const classe = neuf ? 'embarquement' : parti ? 'disparait' : '';
  const l = 7 * carrure;
  return `<g transform="translate(${x} ${y}) scale(${taille})"><g class="${classe}"><path d="M${-l} 0q-1-18 ${l}-18t${l} 18Z" fill="${couleur}" stroke="${E}" stroke-width="1.5"/>`
    + `<circle cy="-22" r="6.5" fill="${PEAUX[indice(id) % 4]}" stroke="${E}" stroke-width="1.5"/>`
    + `<path d="M-2.5-22v.5M2.5-22v.5" stroke="${E}" stroke-width="2" stroke-linecap="round"/>${details()}</g></g>`;
}

/** Portrait (chaîne) pour les cartes de recrue, la liste d'équipage et les disparus. */
export function portrait(id) {
  const image = images[`persos/${id}`];
  if (image) return `<img src="${image}" alt="">`;
  return '<svg viewBox="-22 -47 44 49" preserveAspectRatio="xMidYMax meet" aria-hidden="true">'
    + `<circle cy="-21" r="20" fill="#d9b45c" opacity=".55"/>${silhouette(id, 0, 1)}</svg>`;
}

/** Portrait dans un élément prêt à poser ; un dessin impossible laisse un cadre vide. */
export function visage(id) {
  const cadre = el('span', { class: 'visage', 'aria-hidden': 'true' });
  try {
    cadre.innerHTML = portrait(id);
  } catch (erreur) {
    logErreur('ui.visage', 'portrait impossible', id, erreur);
  }
  return cadre;
}
