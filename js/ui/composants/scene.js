/** Scène SVG illustrative : ciel, astre, décor d'île ou radeau, poteau de crue, eau. */
const NS = 'http://www.w3.org/2000/svg';

function forme(balise, attrs, enfants = []) {
  const n = document.createElementNS(NS, balise);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...enfants);
  return n;
}
// La classe porte le remplissage et le trait (couleurs : tokens.css via composants.css).
const d = (chemin, classe) => forme('path', { d: chemin, class: classe });
const rond = (cx, cy, r, classe) => forme('circle', { cx, cy, r, class: classe });
const bloc = (x, y, width, height, classe) => forme('rect', { x, y, width, height, class: classe });

const DECORS = {
  banc: () => [
    d('M50 112Q120 90 200 96T310 112Z', 'terre'),
    d('M110 98V66M118 96V72M126 97V60M236 101V76M244 103V70', 'trait feuillage gros'),
    d('M172 96V80M180 96V80M168 80q10-12 22-2M188 78q4-16 12-18l10 3', 'trait encre'),
  ],
  clocher: () => [
    d('M160 112V62H200V112Z', 'roche'), d('M154 62L180 24L206 62Z', 'metal'),
    d('M180 24V12M174 17H186', 'trait encre'), d('M172 90V76a8 8 0 0 1 16 0V90Z', 'encre'),
    d('M82 112L108 92L134 112Z M230 112L252 96L274 112Z', 'terre'),
  ],
  vergers: () => [
    d('M55 112Q180 34 305 112Z', 'terre'), d('M130 86V70M180 74V54M232 90V72', 'trait encre gros'),
    rond(130, 64, 14, 'feuillage'), rond(180, 46, 18, 'feuillage'), rond(232, 66, 15, 'feuillage'),
    ...[[124, 62], [186, 42], [174, 52], [236, 68]].map(([x, y]) => rond(x, y, 2.5, 'fruit')),
  ],
  port: () => [
    d('M60 112V98H300V112Z', 'metal'), d('M112 98V34H176M112 50L136 34M168 34V58', 'trait encre tres-gros'),
    bloc(196, 80, 34, 18, 'terre bord'), bloc(232, 80, 34, 18, 'metal bord'), bloc(212, 62, 34, 18, 'terre bord'),
  ],
  rocher: () => [
    d('M112 112L140 76L156 80L172 30L194 44L204 74L228 82L250 112Z', 'roche bord'),
    d('M150 92h60M164 62h30', 'trait metal'),
  ],
  serres: () => [
    d('M70 112V84a34 34 0 0 1 68 0V112 M146 112V70a34 34 0 0 1 68 0V112 M222 112V84a34 34 0 0 1 68 0V112', 'serre'),
    d('M104 50V112M180 36V112M256 50V112', 'trait encre fin'),
    ...[[96, 106], [168, 104], [188, 108], [264, 106]].map(([x, y]) => rond(x, y, 9, 'feuillage')),
  ],
  refuge: () => [
    d('M50 112L74 58L120 50H262L292 66L310 112Z', 'terre'),
    d('M74 58L120 50H262L292 66', 'trait feuillage tres-gros'),
    d('M140 50V38l10-8 10 8V50Z M172 50V34l12-9 12 9V50Z', 'maison'),
    d('M236 50V14h26l-7 8 7 8h-26', 'voile'), d('M184 24q-8-6 0-12t0-10', 'trait roche gros'),
  ],
};

Object.assign(DECORS, {
  phare: () => [
    d('M110 112L140 96H224L252 112Z', 'roche bord'), d('M166 98L172 36H192L198 98Z', 'maison'),
    d('M169 70H195M171 52H193', 'trait encre'), bloc(170, 24, 24, 12, 'voile bord'), d('M168 24L182 12L196 24Z', 'metal'),
    d('M162 30L128 24M202 30L236 24', 'trait roche gros'),
  ],
  moulin: () => [
    d('M60 112Q180 84 300 112Z', 'terre'), d('M160 100L168 50H196L204 100Z', 'maison'), d('M164 50L182 36L200 50Z', 'metal'),
    d('M182 52L148 22M182 52L218 26M182 52L152 82M182 52L214 78', 'trait encre gros'), bloc(176, 84, 12, 16, 'encre'),
  ],
  viaduc: () => [
    d('M50 112V52H310V112H276a26 30 0 0 0-52 0H206a26 30 0 0 0-52 0H136a26 30 0 0 0-52 0Z', 'roche bord'),
    bloc(130, 34, 44, 18, 'metal bord'), bloc(178, 34, 44, 18, 'terre bord'), d('M140 40h8M156 40h8M188 40h8M204 40h8', 'trait encre gros'),
  ],
  eoliennes: () => [
    ...[[110, 40], [180, 28], [250, 46]].flatMap(([x, y]) => [
      d(`M${x} 112V${y}`, 'trait metal gros'), d(`M${x} ${y}v-26M${x} ${y}l22 14M${x} ${y}l-22 14`, 'trait encre gros'), rond(x, y, 4, 'encre'),
    ]), bloc(188, 74, 26, 18, 'terre bord'),
  ],
  carriere: () => [
    d('M50 112V48H96V70H130V92H230V66H266V40H310V112Z', 'terre bord'), d('M70 62h20M104 82h20M240 76h20M276 56h24', 'trait encre'),
    bloc(150, 78, 30, 14, 'maison'), d('M148 78L165 68L182 78Z', 'metal'),
  ],
  chateau: () => [
    d('M90 112Q180 92 270 112Z', 'terre'), d('M168 102V56M192 102V56M168 70L192 90M192 70L168 90', 'trait encre gros'),
    d('M146 56V28Q180 10 214 28V56Z', 'metal bord'), d('M146 40H214', 'trait encre'), d('M214 50q10 20 4 46', 'trait roche gros'),
  ],
  stade: () => [
    d('M66 112L84 58Q180 30 276 58L294 112Z', 'roche bord'), d('M104 112L116 74Q180 56 244 74L256 112Z', 'metal'),
    d('M92 76Q180 50 268 76M84 92Q180 70 276 92', 'trait encre fin'), d('M90 58V22M270 58V22M82 22h16M262 22h16', 'trait encre gros'),
  ],
  observatoire: () => [
    d('M70 112L130 70H230L292 112Z', 'terre'), bloc(150, 50, 60, 22, 'maison'), d('M150 50a30 30 0 0 1 60 0Z', 'metal bord'),
    d('M184 22L196 48', 'trait encre tres-gros'), rond(96, 40, 2, 'encre'), rond(256, 30, 2, 'encre'), rond(234, 18, 2, 'encre'),
  ],
  cretes: () => [
    d('M50 112L100 40L134 72L180 20L228 74L262 44L310 112Z', 'terre bord'),
    d('M82 88H128M150 66H214M236 86H284', 'trait feuillage tres-gros'), d('M180 20V6h18l-5 5 5 5h-18', 'voile'),
  ],
});

/** Ce qu'on rencontre en mer, dessiné à gauche du radeau (un par genre de dilemme). */
const IMAGES = {
  personne: () => [bloc(44, 98, 40, 6, 'terre bord'), rond(60, 86, 4, 'encre'), d('M60 90v8M60 92l-8-10M60 92l8 4', 'trait encre gros')],
  epave: () => [d('M30 104q34-30 68 0Z', 'metal bord'), d('M50 90l-8-16M76 90l6-10', 'trait encre')],
  barque: () => [d('M36 94h56l-10 14H46Z', 'terre bord'), rond(54, 84, 3, 'encre'), rond(74, 84, 3, 'encre'), d('M54 87v7M74 87v7', 'trait encre gros')],
  canot: () => [d('M32 94h62l-11 14H44Z', 'terre bord'), bloc(48, 84, 14, 10, 'metal bord'), bloc(66, 84, 14, 10, 'metal bord')],
  troc: () => [d('M36 94h56l-10 14H46Z', 'terre bord'), rond(54, 84, 3, 'encre'), d('M54 87v7', 'trait encre gros'),
    bloc(66, 86, 16, 8, 'voile bord')],
  poissons: () => [42, 62, 82].map((x, i) => d(`M${x} ${96 - i * 6}q8-7 16 0q-8 7-16 0l-6-5v10Z`, 'metal bord')),
  radeau: () => [bloc(34, 96, 62, 8, 'terre bord'), bloc(44, 84, 16, 12, 'maison'), bloc(64, 88, 20, 8, 'voile bord')],
  fumee: () => [d('M36 106l14-14 22 4 16 10Z', 'roche bord'), d('M62 92q-12-10 0-20t-2-20t10-18', 'trait metal gros')],
  tonneau: () => [d('M52 80h28q8 14 0 28H52q-8-14 0-28Z', 'terre bord'), d('M48 88h36M48 100h36', 'trait encre')],
  bord: () => [rond(60, 74, 5, 'encre'), rond(84, 74, 5, 'encre'), d('M60 80v16M84 80v16M60 86l12-6M84 86l-12-6', 'trait encre gros')],
  oiseaux: () => [d('M38 60q7-9 14 0q7-9 14 0M66 40q6-8 12 0q6-8 12 0M50 82q6-8 12 0q6-8 12 0', 'trait encre gros'), d('M40 106V96h48v10', 'trait encre')],
  voile: () => [d('M40 94h58l-8 14H48Z', 'metal bord'), d('M68 94V50', 'trait encre gros'), d('M68 52l26 36H68Z', 'encre')],
  maison: () => [d('M46 108V82h38v26Z', 'maison'), d('M40 82l25-20 25 20Z', 'terre bord'), bloc(60, 90, 10, 18, 'encre')],
  animal: () => [d('M36 108l10-20h40l10 20Z', 'terre bord'), d('M56 86v-10h18l6-8 4 10-8 4v4M56 76l-6-8', 'trait encre gros')],
  statue: () => [d('M52 108V80q0-22 18-22t18 22v28Z', 'roche bord'), d('M62 78h5M76 78h5M70 80v10M64 96h14M52 66l18-20 18 20', 'trait encre')],
};

/** Radeau et une silhouette par personne (14 au plus). */
function radeau(equipage) {
  const gens = [];
  for (let i = 0; i < Math.min(equipage, 14); i += 1) {
    let x = 134 + i * 7;
    if (x >= 174) x += 14; // on laisse la place du mât
    gens.push(d(`M${x} 100v-9`, 'trait encre gros'), rond(x, 88, 3, 'encre'));
  }
  return [
    d('M128 100h104l-8 12h-88z', 'terre bord'), d('M148 100v12M180 100v12M212 100v12', 'trait encre'),
    d('M180 100V34', 'trait encre gros'), d('M183 38Q222 60 214 82L183 82Z', 'voile'),
    d('M180 34l-14 4 14 4z', 'voile'), ...gens,
  ];
}

/** `s` = vue.scene : { lieu, moment, decor, equipage }. Le niveau d'eau vient de --niveau-eau. */
export function scene(s) {
  const enMer = s.lieu === 'mer';
  const couches = [
    bloc(-360, -400, 1080, 640, 'scene-ciel'), // déborde : « meet » montre plus large que 360
    rond(290, 30, s.moment === 'nuit' ? 10 : 14, 'scene-astre'),
    enMer ? null : forme('g', {}, (DECORS[s.decor] ?? DECORS.rocher)()),
    // Poteau de crue : fixe, l'eau passe devant sa base.
    bloc(318, 44, 14, 96, 'poteau'),
    d('M318 52h8M318 60h5M318 68h8M318 76h5M318 84h8M318 92h5M318 100h8M318 108h5', 'trait encre'),
    forme('g', { class: 'scene-eau' }, [forme('g', { class: 'houle' }, [
      d(`M-360 104 q30 -7 60 0${' t60 0'.repeat(17)} V300 H-360 Z`, 'onde'),
    ])]),
    s.image && IMAGES[s.image] ? forme('g', { class: 'scene-eau' }, IMAGES[s.image]()) : null,
    enMer ? forme('g', { class: 'scene-eau' }, [forme('g', { class: 'tangage' }, radeau(s.equipage))]) : null,
  ];
  return forme('svg', {
    // « meet » : le sommet d'un décor n'est jamais rogné, quelle que soit la hauteur.
    class: 'scene', viewBox: '0 0 360 120', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true',
  }, couches.filter(Boolean));
}
