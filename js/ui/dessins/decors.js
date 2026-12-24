/**
 * Terres de la scène, en chaînes SVG constantes. Repère : (0, 0) = pied du lieu au
 * niveau de la mer du jour 1 ; tout descend jusqu'à y = 320 pour pouvoir être englouti.
 */
const E = '#10222a';

export const maison = (x, h, l, toit, mur = '#cfc6b2') => `<g transform="translate(${x} 0)"><path d="M${-l / 2} 320V${-h * 0.62}h${l}V320Z" fill="${mur}" stroke="${E}" stroke-width="2"/><path d="M${-l / 2 - 7} ${-h * 0.62}L0 ${-h}l${l / 2 + 7} ${h * 0.38}Z" fill="${toit}" stroke="${E}" stroke-width="2"/><path d="M${-l / 2 + 8} ${-h * 0.62 + 10}h11v13h-11ZM${l / 2 - 19} ${-h * 0.62 + 10}h11v13h-11Z" fill="${E}"/><path d="M${l / 5} ${-h * 0.84}v-16h9v24" fill="${mur}" stroke="${E}" stroke-width="2"/></g>`;

const trait = (d, couleur = E, largeur = 2.5) => `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${largeur}" stroke-linecap="round" data-trait="1"/>`;
const plein = (d, couleur) => `<path d="${d}" fill="${couleur}" stroke="${E}" stroke-width="2"/>`;
const rond = (cx, cy, r, couleur) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${couleur}" stroke="${E}" stroke-width="1.5"/>`;
/** Socle rocheux sous les petits décors. */
const socle = (couleur, l = 92) => plein(`M${-l - 22} 320V0L${-l} -72L${-l * 0.4} -84L${l * 0.5} -78L${l} -68L${l + 22} 0V320Z`, couleur);
/** Décor dessiné au-dessus du socle : son sol est à y = -80. */
const pose = (contenu, couleur = '#8a7a52') => `${socle(couleur)}<g transform="translate(0 -80)">${contenu}</g>`;

const GRIS = '#8d999c';
const BOIS = '#a27a4a';
const MUR = '#e9eee6';
const TOIT = '#a34f3d';
const VERT = '#3f6b45';

export const DECORS = {
  // Le bureau de l'Octroi : un guichet sur des fûts, une barrière et son tampon.
  douane: () => `${[-92, -46, 0, 46, 92].map((x) => `<ellipse cx="${x}" cy="-6" rx="24" ry="13" fill="${TOIT}" stroke="${E}" stroke-width="2"/>`).join('')}${plein('M-122-16v-14h244v14Z', BOIS)}${plein('M-74-30v-86h96v86Z', MUR)}${plein('M-88-114l64-34 62 34Z', '#46585c')}${plein('M-54-96h56v34h-56Z', '#f0c766')}${trait('M-54-78h56M-26-96v34', E, 2.5)}${trait('M42-30v-74', E, 6)}${trait('M42-88L120-118', '#b4302a', 9)}${trait('M58-94l8-3M80-103l8-3M102-111l8-3', '#f6f7f2', 9)}${plein('M-112-30v-30h22v30ZM-116-60h30v-8h-30Z', GRIS)}${trait('M-24-148v-26', E, 4)}${plein('M-24-174h30l-8 9 8 9h-30', '#ffc928')}`,
  clocher: () => `<path d="M-30 320V-200h60V320Z" fill="#cfc6b2" stroke="${E}" stroke-width="2.5"/>${plein('M-40-198L0-276l40 78Z', '#46585c')}${trait('M0-276v-26M-10-292h20', E, 4)}${rond(0, -170, 14, '#f6f7f2')}${trait('M0-178v8h7')}<path d="M-10-112v-18a10 10 0 0 1 20 0v18ZM-10-52v-18a10 10 0 0 1 20 0v18Z" fill="${E}"/>${maison(-58, 92, 54, TOIT)}${maison(36, 58, 50, '#7a3d33')}`,
  vergers: () => `${plein('M-130 320V0Q-90-30-60-80Q-10-190 40-150Q90-110 130 0V320Z', '#6d7f3a')}${trait('M-70-50v-40M-20-130v-44M38-138v-50M80-70v-38', '#3a2b22', 6)}${rond(-70, -100, 24, VERT)}${rond(-20, -184, 30, VERT)}${rond(38, -200, 34, '#4d7d4a')}${rond(80, -118, 23, VERT)}${trait('M-28-188v1M46-206v1M30-190v1M-74-96v1', '#e59a5c', 7)}${maison(-20, 66, 50, TOIT, '#b08a5a')}`,
  phare: () => `${plein('M-100 320V10L-66-52l30 10L-8-78l40 26 30-4L96 320Z', '#7d8a8e')}${plein('M-30-60l12-190h40L36-52Z', '#f6f7f2')}<path d="M-24-112h52M-19-180h44" stroke="#b4302a" stroke-width="20"/>${plein('M-22-250h48v-20h-48Z', '#ffc928')}<path d="M-28-270h60L2-296Z" fill="${E}"/><path d="M-22-260L-190-296v68Z" fill="#ffc928" opacity=".22"/>`,
  refuge: () => `${plein('M-170 320V30L-100-120l36 24L-6-320l52 120 26-22L140 320Z', '#4f6b52')}<path d="M-37-200L-6-320l39 90-26-12-14 24-12-18Z" fill="#e9eee6"/>${plein('M-6-320v-42h40l-12 12 12 12H-6', '#ffc928')}${maison(-64, 150, 38, '#ffc928')}${maison(34, 190, 32, TOIT)}`,
  banc: () => pose(`${trait('M-60-2v-30M-50-2v-52M-42-2v-40M52-2v-46M62-2v-34', VERT, 4)}${trait('M-8-12v-20M6-12v-20M-12-32q10-14 24-2M6-34q4-20 14-22l12 4')}`, '#d9b45c'),
  port: () => pose(`${plein('M-100 0v-16H100V0Z', GRIS)}${trait('M-58-16v-90H12M-58-86L-34-106M2-106v30', E, 6)}${plein('M14-38h34v22H14ZM52-38h34v22H52Z', BOIS)}${plein('M32-60h34v22H32Z', TOIT)}`, '#5d6f73'),
  rocher: () => pose(plein('M-68 6L-42-44l18-4L-6-120l22 18 10 40 26 8L74 6Z', GRIS)),
  serres: () => pose(`${plein('M-100 4V-28a32 32 0 0 1 64 0V4ZM-32 4V-48a32 32 0 0 1 64 0V4ZM36 4V-28a32 32 0 0 1 64 0V4Z', '#bfe3d8')}${trait('M-68-60V4M0-80V4M68-60V4', E, 1.5)}${rond(-70, -6, 10, VERT)}${rond(-4, -6, 11, VERT)}${rond(68, -6, 10, VERT)}`),
  moulin: () => pose(`${plein('M-22 4L-14-70h30L24 4Z', MUR)}${plein('M-18-70L0-86l20 16Z', TOIT)}${trait('M0-68L-40-104M0-68L40-100M0-68L-34-30M0-68L38-32', '#3a2b22', 6)}`, '#6d7f3a'),
  viaduc: () => pose(`${plein('M-110 4v-60H110V4H78a26 30 0 0 0-52 0H10a26 30 0 0 0-52 0H-58a26 30 0 0 0-52 0Z', GRIS)}${plein('M-48-76h44v20h-44Z', BOIS)}${plein('M2-76h44v20H2Z', TOIT)}`, '#7d8a8e'),
  eoliennes: () => pose([[-64, -80], [4, -112], [68, -74]].map(([x, y]) => `${trait(`M${x} 4V${y}`, MUR, 6)}${trait(`M${x} ${y}v-30M${x} ${y}l26 16M${x} ${y}l-26 16`, E, 5)}${rond(x, y, 5, MUR)}`).join('')),
  carriere: () => pose(`${plein('M-110 4v-62h46v24h34v22h90V-42h34v-28h16V4Z', BOIS)}${plein('M-22-4h34v-18h-34Z', MUR)}${plein('M-24-22L-5-34l19 12Z', TOIT)}`, '#a27a4a'),
  chateau: () => pose(`${trait('M-12 4v-52M14 4v-52M-12-38L14-16M14-38L-12-16', '#3a2b22', 5)}${plein('M-34-48v-30q34-24 70 0v30Z', GRIS)}${trait('M-34-64h70')}`, '#6d7f3a'),
  stade: () => pose(`${plein('M-104 6L-88-50Q0-84 90-50L106 6Z', MUR)}<path d="M-66 6L-54-34Q0-52 56-34L68 6Z" fill="#46585c"/>${trait('M-84-50v-48M86-50v-48M-94-98h20M76-98h20', E, 4)}`, '#7d8a8e'),
  observatoire: () => pose(`${plein('M-32 4v-44h64V4Z', MUR)}${plein('M-32-40a32 34 0 0 1 64 0Z', GRIS)}${trait('M4-60L24-92', E, 9)}`, '#6d7f3a'),
  cretes: () => pose(`${plein('M-112 6L-68-66l28 30L2-104l42 66 30-32L112 6Z', '#6d7f3a')}${plein('M2-104v-34h24l-8 9 8 9H2', '#ffc928')}`),
};
